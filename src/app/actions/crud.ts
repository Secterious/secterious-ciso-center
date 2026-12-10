"use server";
/**
 * All mutations. Each one: authenticate, check permission, check client scope, validate,
 * write, audit, revalidate. Error text comes from the user's dictionary.
 */
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, t } from "@/db";
import { actorAudit, assertClientAccess, requirePermission, requireUser, type Actor } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { DOMAINS, FRAMEWORKS, SERVICES, SYSTEM_CATEGORIES } from "@/lib/catalog";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { UserError } from "@/lib/errors";
import { normalizeSearch, parseDMY } from "@/lib/format";
import { ForbiddenError } from "@/lib/rbac";
import { num, opt, run, str, type ActionState } from "@/lib/action";
import { getPrefs } from "@/i18n";

async function ctx() {
  const actor = await requireUser();
  const { t: d } = await getPrefs();
  const msgs = { forbidden: d.common.forbidden, generic: d.common.genericError, invalid: d.common.invalid };
  return { actor, d, msgs };
}

function dateField(fd: FormData, key: string, invalidMsg: string, required = false): string | null {
  const raw = str(fd, key);
  if (!raw) {
    if (required) throw new UserError(invalidMsg);
    return null;
  }
  const iso = parseDMY(raw);
  if (!iso) throw new UserError(invalidMsg);
  return iso;
}
const uuid = z.string().uuid();
const money = (fd: FormData, key: string) => {
  const n = num(fd, key);
  return n == null ? null : Math.round(n * 100);
};
const cur = z.enum(["ILS", "USD", "EUR"]);

async function notify(userId: string | null | undefined, actor: Actor, kind: string, title: string, body: string | null, href: string) {
  if (!userId || userId === actor.id) return;
  await (await getDb()).insert(t.notifications).values({ userId, kind, title, body, href });
}

/* ------------------------------------------------------------------ clients */

export async function saveClientAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, d, msgs } = await ctx();
  let newId: string | null = null;
  const r = await run(async () => {
    requirePermission(actor, "client.write");
    const id = str(fd, "id");
    const values = {
      name: z.string().min(2).max(120).parse(str(fd, "name")),
      sector: z.string().min(2).max(80).parse(str(fd, "sector")),
      status: z.enum(["active", "prospect", "paused", "former"]).parse(str(fd, "status") || "active"),
      city: opt(fd, "city"),
      employeeCount: num(fd, "employeeCount"),
      riskLevel: z.enum(["low", "medium", "high", "critical"]).parse(str(fd, "riskLevel") || "medium"),
      leadUserId: opt(fd, "leadUserId") ? uuid.parse(str(fd, "leadUserId")) : null,
      contractValue: money(fd, "contractValue"),
      currency: cur.parse(str(fd, "currency") || "ILS"),
      monthlyHours: num(fd, "monthlyHours"),
      contractStart: dateField(fd, "contractStart", d.common.invalidDate),
      contractEnd: dateField(fd, "contractEnd", d.common.invalidDate),
      contactName: opt(fd, "contactName"),
      contactEmail: opt(fd, "contactEmail") ? z.string().email().parse(str(fd, "contactEmail")) : null,
      contactPhone: opt(fd, "contactPhone"),
      notes: opt(fd, "notes"),
    };
    const db = await getDb();
    if (id) {
      await assertClientAccess(actor, uuid.parse(id));
      await db.update(t.clients).set({ ...values, updatedAt: new Date() }).where(eq(t.clients.id, id));
      await audit(actorAudit(actor), "client.updated", { type: "client", id }, { name: values.name });
    } else {
      const [row] = await db.insert(t.clients).values(values).returning({ id: t.clients.id });
      newId = row.id;
      if (values.leadUserId) await db.insert(t.clientMembers).values({ clientId: row.id, userId: values.leadUserId }).onConflictDoNothing();
      await audit(actorAudit(actor), "client.created", { type: "client", id: row.id }, { name: values.name });
    }
    revalidatePath("/", "layout");
  }, msgs);
  if (newId) redirect(`/clients/${newId}`);
  return r?.ok ? { ok: true, message: d.common.saved } : r;
}

export async function setMemberAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, msgs } = await ctx();
  return run(async () => {
    requirePermission(actor, "client.write");
    const clientId = uuid.parse(str(fd, "clientId"));
    const userId = uuid.parse(str(fd, "userId"));
    const db = await getDb();
    if (str(fd, "op") === "remove") {
      await db.delete(t.clientMembers).where(and(eq(t.clientMembers.clientId, clientId), eq(t.clientMembers.userId, userId)));
    } else {
      await db.insert(t.clientMembers).values({ clientId, userId }).onConflictDoNothing();
      const [c] = await db.select({ name: t.clients.name }).from(t.clients).where(eq(t.clients.id, clientId));
      await notify(userId, actor, "client.member", "צורפת לצוות לקוח", c?.name ?? null, `/clients/${clientId}`);
    }
    await audit(actorAudit(actor), `client.member_${str(fd, "op") === "remove" ? "removed" : "added"}`, { type: "client", id: clientId }, { userId });
    revalidatePath(`/clients/${clientId}`);
  }, msgs);
}

export async function setDomainAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, msgs } = await ctx();
  return run(async () => {
    if (!actor.permissions.has("client.write") && !actor.permissions.has("posture.write")) throw new ForbiddenError("posture.write");
    const clientId = uuid.parse(str(fd, "clientId"));
    await assertClientAccess(actor, clientId);
    const domainKey = z.string().refine((k) => k in DOMAINS).parse(str(fd, "domainKey"));
    const maturity = z.number().int().min(1).max(5).parse(num(fd, "maturity") ?? 1);
    const ownerUserId = opt(fd, "ownerUserId") ? uuid.parse(str(fd, "ownerUserId")) : null;
    const db = await getDb();
    await db.insert(t.clientDomains).values({ clientId, domainKey, maturity, ownerUserId }).onConflictDoUpdate({ target: [t.clientDomains.clientId, t.clientDomains.domainKey], set: { maturity, ownerUserId } });
    await audit(actorAudit(actor), "client.domain_set", { type: "client", id: clientId }, { domainKey, maturity });
    revalidatePath(`/clients/${clientId}`);
  }, msgs);
}

/* -------------------------------------------------------------------- tasks */

export async function saveTaskAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, d, msgs } = await ctx();
  let goTo: string | null = null;
  const r = await run(async () => {
    requirePermission(actor, "task.write");
    const id = str(fd, "id");
    const clientId = uuid.parse(str(fd, "clientId"));
    await assertClientAccess(actor, clientId);
    const parentId = opt(fd, "parentId") ? uuid.parse(str(fd, "parentId")) : null;
    const values = {
      clientId,
      parentId,
      planId: opt(fd, "planId") ? uuid.parse(str(fd, "planId")) : null,
      domainKey: z.string().refine((k) => k in DOMAINS).parse(str(fd, "domainKey")),
      title: z.string().min(2).max(200).parse(str(fd, "title")),
      description: opt(fd, "description"),
      assigneeId: opt(fd, "assigneeId") ? uuid.parse(str(fd, "assigneeId")) : null,
      status: z.enum(["todo", "in_progress", "review", "blocked", "done"]).parse(str(fd, "status") || "todo"),
      priority: z.enum(["low", "medium", "high", "urgent"]).parse(str(fd, "priority") || "medium"),
      dueDate: dateField(fd, "dueDate", d.common.invalidDate),
      estimateHours: num(fd, "estimateHours"),
    };
    const db = await getDb();
    if (parentId) {
      const [p] = await db.select({ clientId: t.tasks.clientId }).from(t.tasks).where(eq(t.tasks.id, parentId));
      if (!p || p.clientId !== clientId) throw new UserError(d.common.invalid);
    }
    if (id) {
      const [prev] = await db.select().from(t.tasks).where(eq(t.tasks.id, uuid.parse(id)));
      if (!prev) throw new UserError(d.common.notFound);
      await assertClientAccess(actor, prev.clientId);
      await db.update(t.tasks).set({ ...values, completedAt: values.status === "done" ? (prev.completedAt ?? new Date()) : null, updatedAt: new Date() }).where(eq(t.tasks.id, id));
      if (values.assigneeId && values.assigneeId !== prev.assigneeId) await notify(values.assigneeId, actor, "task.assigned", "שויכה אליך משימה", values.title, `/tasks/${id}`);
      await audit(actorAudit(actor), "task.updated", { type: "task", id }, { status: values.status });
    } else {
      const [row] = await db.insert(t.tasks).values({ ...values, createdBy: actor.id }).returning({ id: t.tasks.id });
      await notify(values.assigneeId, actor, "task.assigned", "שויכה אליך משימה חדשה", values.title, `/tasks/${row.id}`);
      await audit(actorAudit(actor), "task.created", { type: "task", id: row.id }, { clientId });
      goTo = `/tasks/${parentId ?? row.id}`;
    }
    revalidatePath("/", "layout");
  }, msgs);
  if (goTo) redirect(goTo);
  return r?.ok ? { ok: true, message: d.common.saved } : r;
}

/** Status change: task.write, or the assignee with task.write_own. */
export async function setTaskStatusAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, d, msgs } = await ctx();
  return run(async () => {
    const id = uuid.parse(str(fd, "id"));
    const status = z.enum(["todo", "in_progress", "review", "blocked", "done"]).parse(str(fd, "status"));
    const db = await getDb();
    const [task] = await db.select().from(t.tasks).where(eq(t.tasks.id, id));
    if (!task) throw new UserError(d.common.notFound);
    await assertClientAccess(actor, task.clientId);
    const own = task.assigneeId === actor.id && actor.permissions.has("task.write_own");
    if (!own) requirePermission(actor, "task.write");
    await db.update(t.tasks).set({ status, completedAt: status === "done" ? new Date() : null, updatedAt: new Date() }).where(eq(t.tasks.id, id));
    if (task.createdBy) await notify(task.createdBy, actor, "task.status", `${d.enums.taskStatus[status]}: ${task.title}`, actor.name, `/tasks/${id}`);
    await audit(actorAudit(actor), "task.status_changed", { type: "task", id }, { from: task.status, to: status });
    revalidatePath("/", "layout");
  }, msgs);
}

export async function deleteTaskAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, msgs } = await ctx();
  let back: string | null = null;
  const r = await run(async () => {
    requirePermission(actor, "task.write");
    const id = uuid.parse(str(fd, "id"));
    const db = await getDb();
    const [task] = await db.select().from(t.tasks).where(eq(t.tasks.id, id));
    if (!task) return;
    await assertClientAccess(actor, task.clientId);
    await db.delete(t.tasks).where(eq(t.tasks.id, id));
    await audit(actorAudit(actor), "task.deleted", { type: "task", id }, { title: task.title });
    back = task.parentId ? `/tasks/${task.parentId}` : "/tasks";
  }, msgs);
  if (back) redirect(back);
  return r;
}

/** Comments with @mentions: "@שם פרטי" or "@full name" notifies matching colleagues. */
export async function addCommentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, d, msgs } = await ctx();
  return run(async () => {
    const taskId = uuid.parse(str(fd, "taskId"));
    const body = z.string().min(1).max(4000).parse(str(fd, "body"));
    const db = await getDb();
    const [task] = await db.select().from(t.tasks).where(eq(t.tasks.id, taskId));
    if (!task) throw new UserError(d.common.notFound);
    await assertClientAccess(actor, task.clientId);
    if (!actor.permissions.has("task.write") && !actor.permissions.has("task.write_own")) throw new ForbiddenError("task.write_own");
    await db.insert(t.taskComments).values({ taskId, userId: actor.id, body });
    const users = await db.select({ id: t.users.id, name: t.users.name }).from(t.users);
    const nb = normalizeSearch(body);
    const mentioned = users.filter((u) => nb.includes("@" + normalizeSearch(u.name)) || nb.includes("@" + normalizeSearch(u.name.split(" ")[0])));
    const targets = new Set<string>([...mentioned.map((u) => u.id), ...(task.assigneeId ? [task.assigneeId] : [])]);
    for (const uid of targets) await notify(uid, actor, "task.comment", mentioned.some((m) => m.id === uid) ? `${actor.name} תייג/ה אותך` : `הערה חדשה: ${task.title}`, body.slice(0, 140), `/tasks/${taskId}`);
    await audit(actorAudit(actor), "task.commented", { type: "task", id: taskId });
    revalidatePath(`/tasks/${taskId}`);
  }, msgs);
}

export async function savePlanAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, d, msgs } = await ctx();
  const r = await run(async () => {
    requirePermission(actor, "task.write");
    const clientId = uuid.parse(str(fd, "clientId"));
    await assertClientAccess(actor, clientId);
    const values = { clientId, title: z.string().min(2).max(200).parse(str(fd, "title")), year: z.number().int().min(2020).max(2100).parse(num(fd, "year")), status: z.enum(["draft", "approved", "active", "closed"]).parse(str(fd, "status") || "draft") };
    const db = await getDb();
    const id = str(fd, "id");
    if (id) await db.update(t.workPlans).set(values).where(and(eq(t.workPlans.id, uuid.parse(id)), eq(t.workPlans.clientId, clientId)));
    else await db.insert(t.workPlans).values(values);
    await audit(actorAudit(actor), id ? "plan.updated" : "plan.created", { type: "client", id: clientId }, { title: values.title });
    revalidatePath("/", "layout");
  }, msgs);
  return r?.ok ? { ok: true, message: d.common.saved } : r;
}

/* ------------------------------------------------------------------ posture */

export async function saveSystemAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, d, msgs } = await ctx();
  const r = await run(async () => {
    requirePermission(actor, "posture.write");
    const clientId = uuid.parse(str(fd, "clientId"));
    await assertClientAccess(actor, clientId);
    const values = {
      clientId,
      category: z.string().refine((k) => k in SYSTEM_CATEGORIES).parse(str(fd, "category")),
      vendor: opt(fd, "vendor"),
      product: opt(fd, "product"),
      status: z.enum(["active", "partial", "planned", "missing"]).parse(str(fd, "status")),
      coverage: num(fd, "coverage"),
      renewalDate: dateField(fd, "renewalDate", d.common.invalidDate),
      annualCost: money(fd, "annualCost"),
      currency: cur.parse(str(fd, "currency") || "ILS"),
      notes: opt(fd, "notes"),
    };
    const db = await getDb();
    const id = str(fd, "id");
    if (id) await db.update(t.protectionSystems).set(values).where(and(eq(t.protectionSystems.id, uuid.parse(id)), eq(t.protectionSystems.clientId, clientId)));
    else await db.insert(t.protectionSystems).values(values);
    await audit(actorAudit(actor), id ? "system.updated" : "system.created", { type: "client", id: clientId }, { category: values.category });
    revalidatePath("/", "layout");
  }, msgs);
  return r?.ok ? { ok: true, message: d.common.saved } : r;
}

export async function saveRiskAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, d, msgs } = await ctx();
  const r = await run(async () => {
    requirePermission(actor, "posture.write");
    const clientId = uuid.parse(str(fd, "clientId"));
    await assertClientAccess(actor, clientId);
    const scale = z.number().int().min(1).max(5);
    const values = {
      clientId,
      title: z.string().min(2).max(200).parse(str(fd, "title")),
      domainKey: z.string().refine((k) => k in DOMAINS).parse(str(fd, "domainKey")),
      likelihood: scale.parse(num(fd, "likelihood")),
      impact: scale.parse(num(fd, "impact")),
      status: z.enum(["open", "treating", "accepted", "closed"]).parse(str(fd, "status") || "open"),
      treatment: opt(fd, "treatment"),
      ownerUserId: opt(fd, "ownerUserId") ? uuid.parse(str(fd, "ownerUserId")) : null,
      dueDate: dateField(fd, "dueDate", d.common.invalidDate),
    };
    const db = await getDb();
    const id = str(fd, "id");
    if (id) await db.update(t.risks).set({ ...values, updatedAt: new Date() }).where(and(eq(t.risks.id, uuid.parse(id)), eq(t.risks.clientId, clientId)));
    else await db.insert(t.risks).values(values);
    if (values.likelihood * values.impact >= 20) await notify(values.ownerUserId, actor, "risk.critical", "סיכון קריטי שויך אליך", values.title, `/clients/${clientId}?tab=risks`);
    await audit(actorAudit(actor), id ? "risk.updated" : "risk.created", { type: "client", id: clientId }, { score: values.likelihood * values.impact });
    revalidatePath("/", "layout");
  }, msgs);
  return r?.ok ? { ok: true, message: d.common.saved } : r;
}

export async function saveComplianceAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, d, msgs } = await ctx();
  const r = await run(async () => {
    requirePermission(actor, "posture.write");
    const clientId = uuid.parse(str(fd, "clientId"));
    await assertClientAccess(actor, clientId);
    const framework = z.string().refine((k) => k in FRAMEWORKS).parse(str(fd, "framework"));
    const score = z.number().int().min(0).max(100).parse(num(fd, "score") ?? 0);
    const values = { status: z.enum(["compliant", "partial", "gap", "not_started"]).parse(str(fd, "status")), score, nextAudit: dateField(fd, "nextAudit", d.common.invalidDate), notes: opt(fd, "notes") };
    const db = await getDb();
    await db.insert(t.compliance).values({ clientId, framework, ...values }).onConflictDoUpdate({ target: [t.compliance.clientId, t.compliance.framework], set: values });
    await audit(actorAudit(actor), "compliance.updated", { type: "client", id: clientId }, { framework, score });
    revalidatePath("/", "layout");
  }, msgs);
  return r?.ok ? { ok: true, message: d.common.saved } : r;
}

export async function saveAssessmentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, d, msgs } = await ctx();
  const r = await run(async () => {
    requirePermission(actor, "posture.write");
    const clientId = uuid.parse(str(fd, "clientId"));
    await assertClientAccess(actor, clientId);
    const n = (k: string) => z.number().int().min(0).max(9999).parse(num(fd, k) ?? 0);
    const values = {
      clientId,
      type: z.enum(["risk_survey", "pentest_external", "pentest_internal", "pentest_web", "red_team", "gap_analysis"]).parse(str(fd, "type")),
      title: z.string().min(2).max(200).parse(str(fd, "title")),
      status: z.enum(["planned", "in_progress", "reporting", "delivered", "cancelled"]).parse(str(fd, "status") || "planned"),
      leadUserId: opt(fd, "leadUserId") ? uuid.parse(str(fd, "leadUserId")) : null,
      startDate: dateField(fd, "startDate", d.common.invalidDate),
      endDate: dateField(fd, "endDate", d.common.invalidDate),
      critical: n("critical"), high: n("high"), medium: n("medium"), low: n("low"),
      price: actor.permissions.has("finance.read") ? money(fd, "price") : undefined,
      currency: cur.parse(str(fd, "currency") || "ILS"),
    };
    const db = await getDb();
    const id = str(fd, "id");
    if (id) await db.update(t.assessments).set(values).where(and(eq(t.assessments.id, uuid.parse(id)), eq(t.assessments.clientId, clientId)));
    else await db.insert(t.assessments).values(values);
    await notify(values.leadUserId, actor, "assessment.lead", "מונית להוביל מבדק", values.title, `/assessments`);
    await audit(actorAudit(actor), id ? "assessment.updated" : "assessment.created", { type: "client", id: clientId }, { type: values.type });
    revalidatePath("/", "layout");
  }, msgs);
  return r?.ok ? { ok: true, message: d.common.saved } : r;
}

/* --------------------------------------------------------------------- time */

export async function saveTimeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, d, msgs } = await ctx();
  const r = await run(async () => {
    requirePermission(actor, "time.write_own");
    const clientId = uuid.parse(str(fd, "clientId"));
    await assertClientAccess(actor, clientId);
    const taskId = opt(fd, "taskId") ? uuid.parse(str(fd, "taskId")) : null;
    const db = await getDb();
    if (taskId) {
      const [tk] = await db.select({ clientId: t.tasks.clientId }).from(t.tasks).where(eq(t.tasks.id, taskId));
      if (!tk || tk.clientId !== clientId) throw new UserError(d.common.invalid);
    }
    await db.insert(t.timeEntries).values({
      userId: actor.id,
      clientId,
      taskId,
      workDate: dateField(fd, "workDate", d.common.invalidDate, true)!,
      hours: z.number().positive().max(24).parse(num(fd, "hours")),
      description: z.string().min(2).max(500).parse(str(fd, "description")),
      billable: fd.get("billable") === "on",
      status: "submitted",
    });
    await audit(actorAudit(actor), "time.reported", { type: "client", id: clientId });
    revalidatePath("/", "layout");
  }, msgs);
  return r?.ok ? { ok: true, message: d.common.saved } : r;
}

export async function reviewTimeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, msgs } = await ctx();
  return run(async () => {
    requirePermission(actor, "time.approve");
    const ids = fd.getAll("ids").map((v) => uuid.parse(String(v)));
    const status = z.enum(["approved", "rejected"]).parse(str(fd, "decision"));
    if (!ids.length) return;
    const db = await getDb();
    // Nobody approves their own hours.
    const rows = await db.select({ id: t.timeEntries.id, userId: t.timeEntries.userId }).from(t.timeEntries).where(inArray(t.timeEntries.id, ids));
    const allowed = rows.filter((r) => r.userId !== actor.id).map((r) => r.id);
    if (!allowed.length) return;
    await db.update(t.timeEntries).set({ status, approvedBy: actor.id }).where(inArray(t.timeEntries.id, allowed));
    for (const uid of new Set(rows.filter((r) => allowed.includes(r.id)).map((r) => r.userId))) await notify(uid, actor, "time.reviewed", status === "approved" ? "דיווחי השעות שלך אושרו" : "דיווח שעות נדחה", null, "/time");
    await audit(actorAudit(actor), `time.${status}`, null, { count: allowed.length });
    revalidatePath("/", "layout");
  }, msgs);
}

export async function deleteTimeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, msgs } = await ctx();
  return run(async () => {
    const id = uuid.parse(str(fd, "id"));
    const db = await getDb();
    const [row] = await db.select().from(t.timeEntries).where(eq(t.timeEntries.id, id));
    if (!row) return;
    if (row.userId !== actor.id || row.status === "approved") throw new ForbiddenError("time.delete");
    await db.delete(t.timeEntries).where(eq(t.timeEntries.id, id));
    await audit(actorAudit(actor), "time.deleted", { type: "time", id });
    revalidatePath("/", "layout");
  }, msgs);
}

/* ------------------------------------------------------------ opportunities */

export async function saveOpportunityAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, d, msgs } = await ctx();
  const r = await run(async () => {
    requirePermission(actor, "opportunity.write");
    const clientId = uuid.parse(str(fd, "clientId"));
    await assertClientAccess(actor, clientId);
    const values = {
      clientId,
      title: z.string().min(2).max(200).parse(str(fd, "title")),
      service: z.string().refine((k) => k in SERVICES).parse(str(fd, "service")),
      stage: z.enum(["lead", "qualified", "proposal", "negotiation", "won", "lost"]).parse(str(fd, "stage") || "lead"),
      value: money(fd, "value") ?? 0,
      currency: cur.parse(str(fd, "currency") || "ILS"),
      probability: z.number().int().min(0).max(100).parse(num(fd, "probability") ?? 20),
      expectedClose: dateField(fd, "expectedClose", d.common.invalidDate),
      ownerUserId: opt(fd, "ownerUserId") ? uuid.parse(str(fd, "ownerUserId")) : null,
      notes: opt(fd, "notes"),
    };
    const db = await getDb();
    const id = str(fd, "id");
    if (id) await db.update(t.opportunities).set({ ...values, updatedAt: new Date() }).where(and(eq(t.opportunities.id, uuid.parse(id)), eq(t.opportunities.clientId, clientId)));
    else await db.insert(t.opportunities).values(values);
    await audit(actorAudit(actor), id ? "opportunity.updated" : "opportunity.created", { type: "client", id: clientId }, { stage: values.stage });
    revalidatePath("/", "layout");
  }, msgs);
  return r?.ok ? { ok: true, message: d.common.saved } : r;
}

export async function moveStageAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, msgs } = await ctx();
  return run(async () => {
    requirePermission(actor, "opportunity.write");
    const id = uuid.parse(str(fd, "id"));
    const stage = z.enum(["lead", "qualified", "proposal", "negotiation", "won", "lost"]).parse(str(fd, "stage"));
    const db = await getDb();
    const [o] = await db.select().from(t.opportunities).where(eq(t.opportunities.id, id));
    if (!o) return;
    await assertClientAccess(actor, o.clientId);
    await db.update(t.opportunities).set({ stage, probability: stage === "won" ? 100 : stage === "lost" ? 0 : o.probability, updatedAt: new Date() }).where(eq(t.opportunities.id, id));
    await audit(actorAudit(actor), "opportunity.stage", { type: "opportunity", id }, { from: o.stage, to: stage });
    revalidatePath("/", "layout");
  }, msgs);
}

/* -------------------------------------------------------------------- users */

export async function createUserAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, d, msgs } = await ctx();
  const r = await run(async () => {
    requirePermission(actor, "user.manage");
    const password = z.string().min(12).max(200).parse(typeof fd.get("password") === "string" ? fd.get("password") : "");
    const db = await getDb();
    const email = z.string().email().parse(str(fd, "email").toLowerCase());
    const [exists] = await db.select({ id: t.users.id }).from(t.users).where(eq(t.users.email, email));
    if (exists) throw new UserError(d.common.invalid);
    const role = z.enum(["admin", "ciso_head", "vciso", "analyst", "finance", "viewer"]).parse(str(fd, "role"));
    if (role === "admin" && actor.role !== "admin") throw new ForbiddenError("user.grant_admin");
    const [row] = await db.insert(t.users).values({
      email,
      role,
      name: z.string().min(2).max(100).parse(str(fd, "name")),
      title: opt(fd, "title"),
      phone: opt(fd, "phone"),
      weeklyCapacityHours: z.number().int().min(0).max(80).parse(num(fd, "weeklyCapacityHours") ?? 42),
      passwordHash: await hashPassword(password),
    }).returning({ id: t.users.id });
    await audit(actorAudit(actor), "user.created", { type: "user", id: row.id }, { email });
    revalidatePath("/users");
  }, msgs);
  return r?.ok ? { ok: true, message: d.users.created } : r;
}

export async function updateUserAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, d, msgs } = await ctx();
  const r = await run(async () => {
    requirePermission(actor, "user.manage");
    const id = uuid.parse(str(fd, "id"));
    const db = await getDb();
    const patch: Partial<typeof t.users.$inferInsert> = {};
    // Only a system admin may touch admin accounts or grant the admin role.
    const [target] = await db.select({ role: t.users.role }).from(t.users).where(eq(t.users.id, id));
    if (!target) throw new UserError(d.common.notFound);
    if (actor.role !== "admin" && (target.role === "admin" || str(fd, "role") === "admin")) throw new ForbiddenError("user.grant_admin");
    if (str(fd, "role")) {
      if (id === actor.id) throw new UserError(d.users.self);
      patch.role = z.enum(["admin", "ciso_head", "vciso", "analyst", "finance", "viewer"]).parse(str(fd, "role"));
    }
    if (str(fd, "status")) {
      if (id === actor.id) throw new UserError(d.users.self);
      patch.status = z.enum(["active", "disabled"]).parse(str(fd, "status"));
    }
    if (num(fd, "weeklyCapacityHours") != null) patch.weeklyCapacityHours = z.number().int().min(0).max(80).parse(num(fd, "weeklyCapacityHours"));
    await db.update(t.users).set({ ...patch, updatedAt: new Date() }).where(eq(t.users.id, id));
    if (patch.status === "disabled" || patch.role) await db.delete(t.sessions).where(eq(t.sessions.userId, id)); // force re-login with new rights
    await audit(actorAudit(actor), "user.updated", { type: "user", id }, patch);
    revalidatePath("/users");
  }, msgs);
  return r?.ok ? { ok: true, message: d.common.saved } : r;
}

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { actor, d, msgs } = await ctx();
  const r = await run(async () => {
    const db = await getDb();
    const [u] = await db.select({ hash: t.users.passwordHash }).from(t.users).where(eq(t.users.id, actor.id));
    const current = typeof fd.get("current") === "string" ? (fd.get("current") as string) : "";
    if (!u || !(await verifyPassword(current, u.hash))) throw new UserError(d.settings.wrongPassword);
    const next = z.string().min(12).max(200).parse(fd.get("next"));
    await db.update(t.users).set({ passwordHash: await hashPassword(next), updatedAt: new Date() }).where(eq(t.users.id, actor.id));
    await audit(actorAudit(actor), "user.password_changed", { type: "user", id: actor.id });
  }, msgs);
  return r?.ok ? { ok: true, message: d.settings.passwordChanged } : r;
}
