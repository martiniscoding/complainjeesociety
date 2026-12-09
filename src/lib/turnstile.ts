/**
 * Cloudflare Turnstile verification.
 *
 * The widget on the form mints a token; this checks it with Cloudflare before
 * we write anything. Tokens are single-use and live 300 seconds.
 *
 * Note what this does and does not buy us. It stops a script with no browser,
 * which is the realistic attack. It is NOT a ceiling: Cloudflare's replay
 * rejection is eventually consistent (their SLO covers repeats arriving 5s+
 * after the first redemption), so a burst of concurrent requests reusing one
 * token can partly land. Cloudflare's own guidance is to rate limit as well.
 */

import { TURNSTILE_ACTION } from "@/lib/validation";

const SITEVERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** Cloudflare's always-passes test secret. Development only. */
const DEV_TEST_SECRET = "1x0000000000000000000000000000000AA";

/**
 * Cloudflare's documented test secrets. Worth naming because a successful
 * validation against one omits `action` and reports `hostname` as example.com,
 * so the binding checks below have to stand down or local dev never passes.
 */
const TEST_SECRETS = new Set([
  "1x0000000000000000000000000000000AA", // always passes
  "2x0000000000000000000000000000000AA", // always fails
  "3x0000000000000000000000000000000AA", // always "timeout-or-duplicate"
]);

const VERIFY_TIMEOUT_MS = 8000;

type SiteverifyResponse = {
  success: boolean;
  "error-codes"?: string[];
  action?: string;
  hostname?: string;
  challenge_ts?: string;
};

export type TurnstileResult =
  | { ok: true }
  | { ok: false; reason: string; codes: string[] };

function secretKey(): string | null {
  const configured = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (configured) return configured;
  // Never silently pass in production — a missing secret must fail closed.
  if (process.env.NODE_ENV !== "production") return DEV_TEST_SECRET;
  return null;
}

/** Optional allowlist. Unset means any hostname, which keeps previews working. */
function allowedHostnames(): string[] | null {
  const raw = process.env.TURNSTILE_ALLOWED_HOSTNAMES?.trim();
  if (!raw) return null;
  const list = raw
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return list.length ? list : null;
}

export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string,
): Promise<TurnstileResult> {
  const secret = secretKey();
  if (!secret) {
    console.error(
      "TURNSTILE_SECRET_KEY is not set. Refusing the submission rather than accepting it unverified.",
    );
    return { ok: false, reason: "not-configured", codes: [] };
  }

  const form = new URLSearchParams({ secret, response: token });
  // Cloudflare uses this for its own risk scoring; harmless if absent.
  if (remoteIp && remoteIp !== "unknown") form.set("remoteip", remoteIp);

  let data: SiteverifyResponse;
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
      cache: "no-store",
    });

    // Parse the body whatever the status: Cloudflare answers a bad secret with
    // a 400 that still carries the error codes, and those distinguish "we are
    // misconfigured" from "Cloudflare is unreachable".
    data = (await response.json()) as SiteverifyResponse;
  } catch (error) {
    // Timeout or network failure. Fail closed: an attacker should not be able
    // to wave submissions through by making Cloudflare unreachable.
    console.error("Turnstile siteverify failed", error);
    return { ok: false, reason: "unreachable", codes: [] };
  }

  if (!data.success) {
    const codes = data["error-codes"] ?? [];

    // Our problem, not the visitor's. Say so in the log so a typo'd secret
    // doesn't masquerade as a flood of humans failing a CAPTCHA.
    if (
      codes.includes("invalid-input-secret") ||
      codes.includes("missing-input-secret")
    ) {
      console.error("Turnstile secret key is wrong or missing", codes);
      return { ok: false, reason: "not-configured", codes };
    }

    // `timeout-or-duplicate` means expired or already redeemed — the common
    // honest case is someone leaving the form open past the 5 minute window.
    const reason = codes.includes("timeout-or-duplicate")
      ? "expired"
      : "rejected";
    return { ok: false, reason, codes };
  }

  // Cloudflare's test secrets report no action and a fixed hostname, so the
  // binding checks can't apply to them. They only ever run in development.
  if (TEST_SECRETS.has(secret)) return { ok: true };

  // Bind the token to this form. A valid token minted for another action or
  // another site of ours must not be spendable here.
  if (data.action !== TURNSTILE_ACTION) {
    console.warn("Turnstile action mismatch", data.action);
    return { ok: false, reason: "action-mismatch", codes: [] };
  }

  const allowed = allowedHostnames();
  if (allowed && data.hostname) {
    if (!allowed.includes(data.hostname.toLowerCase())) {
      console.warn("Turnstile hostname mismatch", data.hostname);
      return { ok: false, reason: "hostname-mismatch", codes: [] };
    }
  }

  return { ok: true };
}
