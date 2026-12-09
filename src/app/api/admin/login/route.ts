import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { startAdminSession } from "@/lib/auth";
import { checkRateLimit, clientIp, resetRateLimit } from "@/lib/rate-limit";
import { adminLoginSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Constant-time compare so the response time says nothing about the password. */
function matches(given: string, expected: string): boolean {
  const a = Buffer.from(given, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) {
    // Still burn a comparison of equal length to keep timing flat.
    timingSafeEqual(a, a);
    return false;
  }
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) {
    console.error("ADMIN_PASSWORD is not set.");
    return NextResponse.json(
      { error: "Admin sign-in isn't configured on this deployment." },
      { status: 500 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a JSON body." }, { status: 400 });
  }

  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter the admin password." },
      { status: 400 },
    );
  }

  const key = `login:${clientIp(request.headers)}`;
  const limit = await checkRateLimit(key, {
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Try again in a few minutes." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }

  if (!matches(parsed.data.password, adminPassword)) {
    return NextResponse.json(
      { error: "That password doesn't match. Try again." },
      { status: 401 },
    );
  }

  await resetRateLimit(key);
  await startAdminSession();
  return NextResponse.json({ ok: true });
}
