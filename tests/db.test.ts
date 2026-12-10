import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, type Db } from "@/db/client";
import * as t from "@/db/schema";

let db: Db;
let close: () => Promise<void>;
let userId: string;
let clientId: string;

beforeAll(async () => {
  ({ db, close } = await createDb({ memory: true }));
  [{ id: userId }] = await db.insert(t.users).values({ email: "t@local", name: "בודק", passwordHash: "x" }).returning({ id: t.users.id });
  [{ id: clientId }] = await db.insert(t.clients).values({ name: "לקוח בדיקה", sector: "בדיקות" }).returning({ id: t.clients.id });
});
afterAll(() => close());

const rejects = async (p: Promise<unknown>) => { let err: unknown; try { await p; } catch (e) { err = e; } expect(err, "expected a database error").toBeDefined(); };

describe("database guarantees", () => {
  it("defaults new users to Hebrew", async () => {
    const [u] = await db.select().from(t.users);
    expect(u.locale).toBe("he");
  });

  it("audit log is append-only", async () => {
    await db.insert(t.auditLogs).values({ action: "test.event", actorUserId: userId });
    await rejects(db.execute(sql`UPDATE audit_logs SET action = 'x'`));
    await rejects(db.execute(sql`DELETE FROM audit_logs`));
    const rows = await db.select().from(t.auditLogs);
    expect(rows).toHaveLength(1);
  });

  it("enforces the 1-5 risk scale", async () => {
    await db.insert(t.risks).values({ clientId, title: "סיכון", domainKey: "risk", likelihood: 5, impact: 5 });
    await rejects(db.insert(t.risks).values({ clientId, title: "שגוי", domainKey: "risk", likelihood: 6, impact: 1 }));
  });

  it("rejects time entries over 24 hours or zero", async () => {
    const base = { userId, clientId, workDate: "2026-12-10", description: "עבודה" };
    await db.insert(t.timeEntries).values({ ...base, hours: 8 });
    await rejects(db.insert(t.timeEntries).values({ ...base, hours: 25 }));
    await rejects(db.insert(t.timeEntries).values({ ...base, hours: 0 }));
  });

  it("one compliance row per client and framework", async () => {
    await db.insert(t.compliance).values({ clientId, framework: "iso27001" });
    await rejects(db.insert(t.compliance).values({ clientId, framework: "iso27001" }));
  });

  it("deleting a task deletes its subtasks", async () => {
    const [parent] = await db.insert(t.tasks).values({ clientId, domainKey: "network", title: "אב" }).returning({ id: t.tasks.id });
    await db.insert(t.tasks).values({ clientId, domainKey: "network", title: "תת-משימה", parentId: parent.id });
    await db.execute(sql`DELETE FROM tasks WHERE id = ${parent.id}`);
    const left = await db.select().from(t.tasks);
    expect(left).toHaveLength(0);
  });

  it("stores and searches Hebrew text", async () => {
    const r = await db.execute(sql`SELECT name FROM clients WHERE name ILIKE ${"%בדיקה%"}`);
    expect((r as unknown as { rows: { name: string }[] }).rows[0].name).toBe("לקוח בדיקה");
  });
});
