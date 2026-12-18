import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import {
  checkGlobalComplaintCap,
  checkRateLimit,
  clientIp,
} from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import {
  TURNSTILE_ENABLED,
  complaintSubmissionSchema,
  fieldErrors,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Send a JSON body." },
      { status: 400 },
    );
  }

  // Honeypot first: a bot fills every input it finds. Answer exactly like a
  // success so it has nothing to learn, and write nothing.
  const honeypot = (body as { website?: unknown } | null)?.website;
  if (typeof honeypot === "string" && honeypot.trim() !== "") {
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const parsed = complaintSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Check the highlighted fields.",
        fields: fieldErrors(parsed.error),
      },
      { status: 400 },
    );
  }

  const ip = clientIp(request.headers);
  const limit = await checkRateLimit(`complaint:${ip}`);
  if (!limit.ok) {
    return NextResponse.json(
      {
        error:
          "You've sent a few complaints already. Try again in an hour, or add the rest to your next one.",
      },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }

  // The bot check, skipped entirely while TURNSTILE_ENABLED is false. The
  // branch below is left intact so turning it back on is a one-line change.
  if (TURNSTILE_ENABLED) {
    const verdict = await verifyTurnstileToken(
      parsed.data.turnstileToken ?? "",
      ip,
    );

    if (!verdict.ok) {
      if (verdict.reason === "not-configured") {
        return NextResponse.json(
          { error: "Verification isn't configured on this deployment." },
          { status: 500 },
        );
      }

      if (verdict.reason === "unreachable") {
        // Fail closed. Letting submissions through when Cloudflare is
        // unreachable would hand an attacker a way to switch the check off.
        return NextResponse.json(
          {
            error:
              "We couldn't complete the verification check. Try again in a moment.",
          },
          { status: 503 },
        );
      }

      if (verdict.reason === "expired") {
        return NextResponse.json(
          {
            error:
              "That verification expired. We've refreshed it — please send again.",
          },
          { status: 403 },
        );
      }

      return NextResponse.json(
        { error: "We couldn't verify that you're human. Please try again." },
        { status: 403 },
      );
    }
  }

  // Last, and only for a submission that has passed everything else: the
  // ceiling on how much can be written per hour no matter who is sending it.
  const global = await checkGlobalComplaintCap();
  if (!global.ok) {
    console.error(
      "Global hourly complaint cap reached — refusing writes until it resets.",
    );
    return NextResponse.json(
      {
        error:
          "We're receiving an unusual number of complaints right now. Please try again shortly — nothing you wrote was lost.",
      },
      { status: 503, headers: { "Retry-After": String(global.retryAfter) } },
    );
  }

  try {
    await getDb().insert(schema.complaints).values({
      studentName: parsed.data.studentName,
      mentorName: parsed.data.mentorName,
      headMentorName: parsed.data.headMentorName,
      complaint: parsed.data.complaint,
    });
  } catch (error) {
    console.error("Failed to save complaint", error);
    return NextResponse.json(
      { error: "We couldn't save your complaint. Try again in a moment." },
      { status: 500 },
    );
  }

  // Nothing about the stored row goes back to the public client.
  return NextResponse.json({ ok: true }, { status: 201 });
}
