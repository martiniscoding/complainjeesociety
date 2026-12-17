import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { isAdmin } from "@/lib/auth";
import { complaintFilterSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** LIKE wildcards typed into the search box should match literally. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function GET(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const url = new URL(request.url);
  const filter = complaintFilterSchema.parse(url.searchParams.get("filter"));
  const query = (url.searchParams.get("q") ?? "").trim().slice(0, 120);

  const { complaints } = schema;

  const conditions = [];
  if (filter === "pending") conditions.push(eq(complaints.isResolved, false));
  if (filter === "resolved") conditions.push(eq(complaints.isResolved, true));
  if (query) {
    const pattern = `%${escapeLike(query)}%`;
    conditions.push(
      or(
        ilike(complaints.studentName, pattern),
        ilike(complaints.mentorName, pattern),
        ilike(complaints.headMentorName, pattern),
      ),
    );
  }

  const db = getDb();

  try {
    // Sequential on purpose. Running these in parallel shares one session on
    // PGlite (the local dev database), which clobbers the unnamed prepared
    // statement mid-flight. Two short round trips cost almost nothing here.
    const rows = await db
      .select()
      .from(complaints)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(complaints.createdAt))
      .limit(500);

    // Stats describe the whole inbox, not the current filter.
    const [totals] = await db
      .select({
        total: sql<number>`cast(count(*) as int)`,
        resolved: sql<number>`cast(count(*) filter (where ${complaints.isResolved}) as int)`,
      })
      .from(complaints);

    return NextResponse.json({
      complaints: rows,
      stats: {
        total: totals.total,
        resolved: totals.resolved,
        pending: totals.total - totals.resolved,
      },
    });
  } catch (error) {
    console.error("Failed to load complaints", error);
    return NextResponse.json(
      { error: "Couldn't load complaints." },
      { status: 500 },
    );
  }
}
