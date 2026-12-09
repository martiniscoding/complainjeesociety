import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { complaintInputSchema, fieldErrors } from "@/lib/validation";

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

  const parsed = complaintInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Check the highlighted fields.",
        fields: fieldErrors(parsed.error),
      },
      { status: 400 },
    );
  }

  const limit = checkRateLimit(`complaint:${clientIp(request.headers)}`);
  if (!limit.ok) {
    return NextResponse.json(
      {
        error:
          "You've sent a few complaints already. Try again in an hour, or add the rest to your next one.",
      },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }

  try {
    await getDb().insert(schema.complaints).values({
      mentorName: parsed.data.mentorName,
      studentName: parsed.data.studentName,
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
