import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const complaints = pgTable(
  "complaints",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentName: text("student_name").notNull(),
    mentorName: text("mentor_name").notNull(),
    // Nullable because complaints filed before this field existed don't have
    // one. The form requires it; the admin list shows a dash for the old rows.
    headMentorName: text("head_mentor_name"),
    complaint: text("complaint").notNull(),
    isResolved: boolean("is_resolved").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (table) => [
    index("complaints_created_at_idx").on(table.createdAt),
    index("complaints_is_resolved_idx").on(table.isResolved),
  ],
);

export type Complaint = typeof complaints.$inferSelect;
export type NewComplaint = typeof complaints.$inferInsert;

/**
 * Shared counters for the rate limiter.
 *
 * These live in Postgres rather than process memory because on Vercel every
 * serverless instance has its own memory — so an in-memory limit quietly
 * multiplies by the number of running instances, loosening exactly when a
 * flood scales the app out. One row per key per window; expired rows are
 * pruned opportunistically on write.
 */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull().default(0),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("rate_limits_reset_at_idx").on(table.resetAt)],
);

export type RateLimitRow = typeof rateLimits.$inferSelect;
