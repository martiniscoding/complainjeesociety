/**
 * A throwaway Postgres for local development.
 *
 * Runs PGlite (Postgres compiled to WASM) behind a real TCP socket, so the app,
 * drizzle-kit and psql all talk to it exactly as they would to Neon. Data lives
 * in ./.pglite — delete that folder to start clean.
 *
 *   npm run db:local
 */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const dataDir = process.env.PGLITE_DATA_DIR ?? "./.pglite";
const port = Number(process.env.PGLITE_PORT ?? 5432);

const db = await PGlite.create({ dataDir });
const server = new PGLiteSocketServer({
  db,
  port,
  host: "127.0.0.1",
  maxConnections: 10,
});

await server.start();
console.log(
  `Local Postgres ready on postgres://postgres@127.0.0.1:${port}/postgres (data in ${dataDir})`,
);

async function shutdown() {
  await server.stop();
  await db.close();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
