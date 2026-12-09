import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { isAdmin } from "@/lib/auth";
import { patchComplaintSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Unknown complaint." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a JSON body." }, { status: 400 });
  }

  const parsed = patchComplaintSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Send isResolved as true or false." },
      { status: 400 },
    );
  }

  const { isResolved } = parsed.data;

  try {
    const [updated] = await getDb()
      .update(schema.complaints)
      .set({
        isResolved,
        resolvedAt: isResolved ? new Date() : null,
      })
      .where(eq(schema.complaints.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Unknown complaint." },
        { status: 404 },
      );
    }

    return NextResponse.json({ complaint: updated });
  } catch (error) {
    console.error("Failed to update complaint", error);
    return NextResponse.json(
      { error: "Couldn't update that complaint." },
      { status: 500 },
    );
  }
}
