/**
 * Database client factory. No "server-only" import here so scripts and tests can use it;
 * application code imports `db` from "@/db" which is server-only.
 *
 *  - DATABASE_URL set   -> PostgreSQL via node-postgres (production, staging)
 *  - otherwise          -> PGlite (real Postgres 17 compiled to WASM), file-backed in DATA_DIR
 *  - { memory: true }   -> PGlite in memory (tests)
 */
import fs from "node:fs";
import path from "node:path";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

const MIGRATIONS = path.join(process.cwd(), "drizzle");

export async function createDb(opts: { memory?: boolean } = {}): Promise<{ db: Db; close: () => Promise<void> }> {
  if (process.env.DATABASE_URL && !opts.memory) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
    const db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS });
    return { db, close: () => pool.end() };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dataDir = opts.memory ? undefined : path.resolve(process.env.DATA_DIR ?? "data", "pglite");
  if (dataDir) fs.mkdirSync(path.dirname(dataDir), { recursive: true });
  const client = dataDir ? new PGlite(dataDir) : new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return { db: db as unknown as Db, close: () => client.close() };
}
