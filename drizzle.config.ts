import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Next.js reads .env.local first; mirror that so drizzle-kit and the app always
// point at the same database. dotenv never overwrites an already-set var.
config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  verbose: true,
  strict: true,
});
