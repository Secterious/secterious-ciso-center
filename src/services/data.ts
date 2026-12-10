import "server-only";
import { and, asc, desc, eq, gte, inArray, lte, ne, sql, type SQL } from "drizzle-orm";
import { getDb, t } from "@/db";
import { visibleClientIds, type Actor } from "@/lib/auth";
import { addDays, todayIL, weekStart } from "@/lib/format";

/**
 * Read services. Every client-owned query goes through `scope()`, which restricts rows to the
 * clients the actor may see. Pages never query client data directly.
 */
async function scope(a: Actor, col: Parameters<typeof eq>[0]): Promise<SQL | undefined | "none"> {
  const ids = await visibleClientIds(a);
  if (ids === null) return undefined;
  if (ids.length === 0) return "none";
  return inArray(col as never, ids);
}

export async function listUsers() {
  const db = await getDb();
  return db.select().from(t.users).orderBy(asc(t.users.name));
}

export type UserLite = { id: string; name: string; role: string; title: string | null; status: string; weeklyCapacityHours: number };
export async function userMap() {
  const users = await listUsers();
  return new Map<string, UserLite>(users.map((u) => [u.id, u]));
}

export async function listClients(a: Actor, statuses: ("active" | "prospect" | "paused" | "former")[] = ["active", "paused"]) {
  const db = await getDb();
  const s = await scope(a, t.clients.id);
  if (s === "none") return [];
  return db.select().from(t.clients).where(and(inArray(t.clients.status, statuses), s)).orderBy(asc(t.clients.name));
}

export async function getClient(a: Actor, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const s = await scope(a, t.clients.id);
  if (s === "none") return null;
  const [c] = await db.select().from(t.clients).where(and(eq(t.clients.id, id), s)).limit(1);
  return c ?? null;
}

export async function clientMembers(clientId: string) {
  const db = await getDb();
  return db.select({ userId: t.clientMembers.userId }).from(t.clientMembers).where(eq(t.clientMembers.clientId, clientId));
}

export async function allMemberships() {
  const db = await getDb();
  return db.select().from(t.clientMembers);
}

export async function clientDomains(clientId: string) {
  const db = await getDb();
  return db.select().from(t.clientDomains).where(eq(t.clientDomains.clientId, clientId));
}

export async function listAllDomains(a: Actor) {
  const db = await getDb();
  const s = await scope(a, t.clientDomains.clientId);
  if (s === "none") return [];
  return db.select().from(t.clientDomains).where(s);
}

export async function listTasks(a: Actor, f: { clientId?: string; assigneeId?: string; openOnly?: boolean } = {}) {
  const db = await getDb();
  const s = await scope(a, t.tasks.clientId);
  if (s === "none") return [];
  return db
    .select()
    .from(t.tasks)
    .where(and(s, f.clientId ? eq(t.tasks.clientId, f.clientId) : undefined, f.assigneeId ? eq(t.tasks.assigneeId, f.assigneeId) : undefined, f.openOnly ? ne(t.tasks.status, "done") : undefined))
    .orderBy(asc(t.tasks.dueDate), asc(t.tasks.title));
}

export async function getTask(a: Actor, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const s = await scope(a, t.tasks.clientId);
  if (s === "none") return null;
  const [row] = await db.select().from(t.tasks).where(and(eq(t.tasks.id, id), s)).limit(1);
  return row ?? null;
}

export async function taskComments(taskId: string) {
  const db = await getDb();
  return db.select().from(t.taskComments).where(eq(t.taskComments.taskId, taskId)).orderBy(asc(t.taskComments.createdAt));
}

export async function listPlans(a: Actor, clientId?: string) {
  const db = await getDb();
  const s = await scope(a, t.workPlans.clientId);
  if (s === "none") return [];
  return db.select().from(t.workPlans).where(and(s, clientId ? eq(t.workPlans.clientId, clientId) : undefined)).orderBy(desc(t.workPlans.year));
}

export async function listSystems(a: Actor, clientId?: string) {
  const db = await getDb();
  const s = await scope(a, t.protectionSystems.clientId);
  if (s === "none") return [];
  return db.select().from(t.protectionSystems).where(and(s, clientId ? eq(t.protectionSystems.clientId, clientId) : undefined)).orderBy(asc(t.protectionSystems.category));
}

export async function listRisks(a: Actor, clientId?: string) {
  const db = await getDb();
  const s = await scope(a, t.risks.clientId);
  if (s === "none") return [];
  return db
    .select()
    .from(t.risks)
    .where(and(s, clientId ? eq(t.risks.clientId, clientId) : undefined))
    .orderBy(desc(sql`${t.risks.likelihood} * ${t.risks.impact}`));
}

export async function listCompliance(a: Actor, clientId?: string) {
  const db = await getDb();
  const s = await scope(a, t.compliance.clientId);
  if (s === "none") return [];
  return db.select().from(t.compliance).where(and(s, clientId ? eq(t.compliance.clientId, clientId) : undefined));
}

export async function listAssessments(a: Actor, clientId?: string) {
  const db = await getDb();
  const s = await scope(a, t.assessments.clientId);
  if (s === "none") return [];
  return db.select().from(t.assessments).where(and(s, clientId ? eq(t.assessments.clientId, clientId) : undefined)).orderBy(desc(t.assessments.startDate));
}

export async function listOpportunities(a: Actor) {
  const db = await getDb();
  const s = await scope(a, t.opportunities.clientId);
  if (s === "none") return [];
  return db.select().from(t.opportunities).where(s).orderBy(asc(t.opportunities.expectedClose));
}

/** Time entries. Without time.read_all the actor only sees their own rows. */
export async function listTime(a: Actor, f: { from?: string; to?: string; userId?: string; clientId?: string; status?: "submitted" } = {}) {
  const db = await getDb();
  const readAll = a.permissions.has("time.read_all");
  const s = await scope(a, t.timeEntries.clientId);
  if (readAll && s === "none") return [];
  return db
    .select()
    .from(t.timeEntries)
    .where(
      and(
        readAll ? (s === "none" ? undefined : s) : eq(t.timeEntries.userId, a.id),
        f.from ? gte(t.timeEntries.workDate, f.from) : undefined,
        f.to ? lte(t.timeEntries.workDate, f.to) : undefined,
        f.userId ? eq(t.timeEntries.userId, f.userId) : undefined,
        f.clientId ? eq(t.timeEntries.clientId, f.clientId) : undefined,
        f.status ? eq(t.timeEntries.status, f.status) : undefined,
      ),
    )
    .orderBy(desc(t.timeEntries.workDate), desc(t.timeEntries.createdAt));
}

export async function listAudit(limit = 60) {
  const db = await getDb();
  return db.select().from(t.auditLogs).orderBy(desc(t.auditLogs.createdAt)).limit(limit);
}

/* ------------------------------------------------------------ derived views */

export function riskScore(r: { likelihood: number; impact: number }) {
  return r.likelihood * r.impact;
}
export function riskBand(score: number): "low" | "medium" | "high" | "critical" {
  return score >= 20 ? "critical" : score >= 12 ? "high" : score >= 6 ? "medium" : "low";
}

/** Capacity per employee for the Israeli work week containing `day`. */
export async function capacity(a: Actor, day = todayIL()) {
  const users = (await listUsers()).filter((u) => u.status === "active" && u.role !== "finance" && u.role !== "viewer");
  const from = weekStart(day);
  const to = addDays(from, 6);
  const db = await getDb();
  const open = await db
    .select({ assigneeId: t.tasks.assigneeId, hours: sql<number>`coalesce(sum(${t.tasks.estimateHours}), 0)`, n: sql<number>`count(*)` })
    .from(t.tasks)
    .where(ne(t.tasks.status, "done"))
    .groupBy(t.tasks.assigneeId);
  const dueThisWeek = await db
    .select({ assigneeId: t.tasks.assigneeId, hours: sql<number>`coalesce(sum(${t.tasks.estimateHours}), 0)` })
    .from(t.tasks)
    .where(and(ne(t.tasks.status, "done"), lte(t.tasks.dueDate, addDays(to, 14))))
    .groupBy(t.tasks.assigneeId);
  const reported = await db
    .select({ userId: t.timeEntries.userId, hours: sql<number>`coalesce(sum(${t.timeEntries.hours}), 0)` })
    .from(t.timeEntries)
    .where(and(gte(t.timeEntries.workDate, from), lte(t.timeEntries.workDate, to)))
    .groupBy(t.timeEntries.userId);
  const by = <T extends { hours: number }>(rows: T[], key: (r: T) => string | null) => new Map(rows.map((r) => [key(r), Number(r.hours)]));
  const openMap = by(open, (r) => r.assigneeId);
  const openCount = new Map(open.map((r) => [r.assigneeId, Number(r.n)]));
  // Planned load for the week: tasks due within ~3 weeks, spread evenly over 3 weeks.
  const plannedMap = by(dueThisWeek, (r) => r.assigneeId);
  const repMap = by(reported, (r) => r.userId);
  void a;
  return {
    from,
    to,
    rows: users.map((u) => {
      const planned = Math.round(((plannedMap.get(u.id) ?? 0) / 3) * 10) / 10;
      return {
        user: u,
        openHours: openMap.get(u.id) ?? 0,
        openTasks: openCount.get(u.id) ?? 0,
        planned,
        reported: repMap.get(u.id) ?? 0,
        utilization: u.weeklyCapacityHours ? planned / u.weeklyCapacityHours : 0,
      };
    }),
  };
}

export type AlertItem = { kind: "overdueTask" | "renewal" | "audit" | "overload" | "contractEnd" | "criticalRisk" | "pendingTime"; severity: "danger" | "warning" | "primary"; title: string; detail: string; href: string; date?: string | null };

/** Computed alerts, always current. Scoped to what the actor can see. */
export async function computeAlerts(a: Actor): Promise<AlertItem[]> {
  const today = todayIL();
  const soon = addDays(today, 30);
  const [clients, tasks, systems, compliance, risks] = await Promise.all([
    listClients(a, ["active", "paused"]),
    listTasks(a, { openOnly: true }),
    listSystems(a),
    listCompliance(a),
    listRisks(a),
  ]);
  const cName = new Map(clients.map((c) => [c.id, c.name]));
  const out: AlertItem[] = [];
  for (const tk of tasks) if (tk.dueDate && tk.dueDate < today && (a.permissions.has("task.write") || tk.assigneeId === a.id)) out.push({ kind: "overdueTask", severity: "danger", title: tk.title, detail: cName.get(tk.clientId) ?? "", href: `/tasks/${tk.id}`, date: tk.dueDate });
  for (const r of risks) if (riskScore(r) >= 20 && r.status === "open") out.push({ kind: "criticalRisk", severity: "danger", title: r.title, detail: cName.get(r.clientId) ?? "", href: `/clients/${r.clientId}?tab=risks`, date: r.dueDate });
  for (const s of systems) if (s.renewalDate && s.renewalDate >= today && s.renewalDate <= soon) out.push({ kind: "renewal", severity: "warning", title: `${s.category}${s.product ? ` · ${s.product}` : ""}`, detail: cName.get(s.clientId) ?? "", href: `/clients/${s.clientId}?tab=posture`, date: s.renewalDate });
  for (const c of compliance) if (c.nextAudit && c.nextAudit >= today && c.nextAudit <= addDays(today, 45)) out.push({ kind: "audit", severity: "warning", title: c.framework, detail: cName.get(c.clientId) ?? "", href: `/clients/${c.clientId}?tab=risks`, date: c.nextAudit });
  for (const c of clients) if (c.contractEnd && c.contractEnd >= today && c.contractEnd <= addDays(today, 60)) out.push({ kind: "contractEnd", severity: "warning", title: c.name, detail: "", href: `/clients/${c.id}`, date: c.contractEnd });
  if (a.permissions.has("task.write") || a.permissions.has("time.approve")) {
    const cap = await capacity(a);
    for (const r of cap.rows) if (r.utilization > 1) out.push({ kind: "overload", severity: "warning", title: r.user.name, detail: `${Math.round(r.utilization * 100)}%`, href: "/capacity" });
  }
  if (a.permissions.has("time.approve")) {
    const pending = await listTime(a, { status: "submitted" });
    if (pending.length) out.push({ kind: "pendingTime", severity: "primary", title: String(pending.length), detail: "", href: "/time?view=approve" });
  }
  const rank = { danger: 0, warning: 1, primary: 2 };
  return out.sort((x, y) => rank[x.severity] - rank[y.severity] || (x.date ?? "9").localeCompare(y.date ?? "9"));
}
