"use client";

import Script from "next/script";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { TURNSTILE_ACTION } from "@/lib/validation";

/**
 * Cloudflare Turnstile, rendered explicitly rather than by class name.
 *
 * Explicit rendering is the point: it gives us the widget id, so the form can
 * reset the widget after a rejected submission. Tokens are single-use and
 * expire after 300 seconds, so a long complaint can outlive its token — the
 * expiry callback below quietly fetches a fresh one instead of letting someone
 * reach the end of a careful paragraph and get bounced.
 */

type RenderOptions = {
  sitekey: string;
  action?: string;
  theme?: "light" | "dark" | "auto";
  size?: "normal" | "flexible" | "compact";
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
  "timeout-callback"?: () => void;
};

type TurnstileApi = {
  render: (el: HTMLElement, options: RenderOptions) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/** Cloudflare's always-passes test sitekey. Works on localhost. Dev only. */
const DEV_TEST_SITE_KEY = "1x00000000000000000000AA";

/**
 * The sitekey is public by design — it ships in the HTML. Falling back to the
 * test key keeps `npm run dev` working without a Cloudflare account, but never
 * in production, where a missing key must not quietly disable the check.
 */
function resolveSiteKey(): string | null {
  const configured = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV !== "production") return DEV_TEST_SITE_KEY;
  return null;
}

export type TurnstileHandle = {
  /** Discard the current token and fetch a new one. */
  reset: () => void;
};

type Props = {
  /** Fires with a token when solved, and with null when it expires or errors. */
  onToken: (token: string | null) => void;
  ref?: React.Ref<TurnstileHandle>;
  className?: string;
};

export function TurnstileWidget({ onToken, ref, className }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [scriptReady, setScriptReady] = useState(false);

  const siteKey = resolveSiteKey();

  // Keep the latest callback without re-rendering the widget when it changes.
  const onTokenRef = useRef(onToken);
  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useImperativeHandle(
    ref,
    () => ({
      reset: () => {
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.reset(widgetIdRef.current);
          onTokenRef.current(null);
        }
      },
    }),
    [],
  );

  useEffect(() => {
    if (!scriptReady || !siteKey) return;
    const container = containerRef.current;
    if (!container || widgetIdRef.current || !window.turnstile) return;

    widgetIdRef.current = window.turnstile.render(container, {
      sitekey: siteKey,
      action: TURNSTILE_ACTION,
      theme: "dark",
      size: "flexible",
      callback: (token) => onTokenRef.current(token),
      "expired-callback": () => {
        onTokenRef.current(null);
        if (widgetIdRef.current) window.turnstile?.reset(widgetIdRef.current);
      },
      "error-callback": () => onTokenRef.current(null),
      "timeout-callback": () => onTokenRef.current(null),
    });

    return () => {
      const id = widgetIdRef.current;
      widgetIdRef.current = null;
      if (id && window.turnstile) window.turnstile.remove(id);
    };
  }, [scriptReady, siteKey]);

  if (!siteKey) {
    // Production with no key configured. The server rejects every submission
    // in this state anyway; say so plainly rather than showing an empty gap.
    return (
      <p className="text-[0.8125rem] leading-relaxed text-alarm">
        Verification isn&rsquo;t configured on this deployment, so the form
        can&rsquo;t accept complaints right now.
      </p>
    );
  }

  return (
    <>
      <Script
        src={SCRIPT_SRC}
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
      />
      <div ref={containerRef} className={className} />
    </>
  );
}
