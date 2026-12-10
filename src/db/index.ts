import "server-only";
import { createDb, type Db } from "./client";

// One connection per server process, survives dev hot reloads.
const g = globalThis as unknown as { __ccDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  if (!g.__ccDb) {
    g.__ccDb = createDb().then((r) => r.db);
    g.__ccDb.catch(() => (g.__ccDb = undefined));
  }
  return g.__ccDb;
}

export * as t from "./schema";
