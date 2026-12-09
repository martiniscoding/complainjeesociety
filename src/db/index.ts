import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Next.js reloads modules in dev; keep one pool on globalThis so hot reloads
// don't leak connections. Created lazily so a missing DATABASE_URL fails at
// request time with a clear message rather than at build/import time.
const globalForDb = globalThis as unknown as {
  __jeeSocietyDb?: ReturnType<typeof drizzle<typeof schema>>;
};

export function getDb() {
  if (globalForDb.__jeeSocietyDb) return globalForDb.__jeeSocietyDb;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.",
    );
  }

  const client = postgres(connectionString, {
    // Neon's pooled endpoint (pgbouncer) does not support prepared statements.
    prepare: false,
    max: 5,
  });

  const db = drizzle(client, { schema });
  globalForDb.__jeeSocietyDb = db;
  return db;
}

export { schema };
