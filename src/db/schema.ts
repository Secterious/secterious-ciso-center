/**
 * SECTERIOUS | CISO COMMAND CENTER data model.
 *
 * Single company (SECTERIOUS), one CISO department. Employees are users with a role; client
 * visibility is scoped through client_members unless the role grants "all clients".
 * Money is stored as integer minor units (agorot / cents) with an explicit currency.
 * Timestamps are UTC (timestamptz); display is always Asia/Jerusalem.
 */
import { sql } from "drizzle-orm";
import {
  boolean, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, real, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().default(sql`gen_random_uuid()`);
const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updated = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const roleEnum = pgEnum("role", ["admin", "ciso_head", "vciso", "analyst", "finance", "viewer"]);
export const languageEnum = pgEnum("language", ["he", "en"]);
export const currencyEnum = pgEnum("currency", ["ILS", "USD", "EUR"]);
export const userStatusEnum = pgEnum("user_status", ["active", "disabled"]);
export const clientStatusEnum = pgEnum("client_status", ["active", "prospect", "paused", "former"]);
export const riskLevelEnum = pgEnum("risk_level", ["low", "medium", "high", "critical"]);
export const taskStatusEnum = pgEnum("task_status", ["todo", "in_progress", "review", "blocked", "done"]);
export const priorityEnum = pgEnum("priority", ["low", "medium", "high", "urgent"]);
export const planStatusEnum = pgEnum("plan_status", ["draft", "approved", "active", "closed"]);
export const systemStatusEnum = pgEnum("system_status", ["active", "partial", "planned", "missing"]);
export const riskStatusEnum = pgEnum("risk_status", ["open", "treating", "accepted", "closed"]);
export const complianceStatusEnum = pgEnum("compliance_status", ["compliant", "partial", "gap", "not_started"]);
export const assessmentTypeEnum = pgEnum("assessment_type", ["risk_survey", "pentest_external", "pentest_internal", "pentest_web", "red_team", "gap_analysis"]);
export const assessmentStatusEnum = pgEnum("assessment_status", ["planned", "in_progress", "reporting", "delivered", "cancelled"]);
export const timeStatusEnum = pgEnum("time_status", ["draft", "submitted", "approved", "rejected"]);
export const oppStageEnum = pgEnum("opp_stage", ["lead", "qualified", "proposal", "negotiation", "won", "lost"]);

export type Role = (typeof roleEnum.enumValues)[number];
export type Language = (typeof languageEnum.enumValues)[number];
export type Currency = (typeof currencyEnum.enumValues)[number];

/* ------------------------------------------------------------------ people */

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  title: text("title"),
  phone: text("phone"),
  role: roleEnum("role").notNull().default("analyst"),
  status: userStatusEnum("status").notNull().default("active"),
  passwordHash: text("password_hash").notNull(),
  mfaEnabled: boolean("mfa_enabled").notNull().default(false),
  mfaSecretEnc: text("mfa_secret_enc"),
  locale: languageEnum("locale").notNull().default("he"),
  weeklyCapacityHours: integer("weekly_capacity_hours").notNull().default(42),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: created(),
  updatedAt: updated(),
}, (tb) => [uniqueIndex("users_email_uq").on(tb.email)]);

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256 of the cookie token
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  mfaVerified: boolean("mfa_verified").notNull().default(false),
  ip: text("ip"),
  userAgent: text("user_agent"),
  createdAt: created(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/* ----------------------------------------------------------------- clients */

export const clients = pgTable("clients", {
  id: id(),
  name: text("name").notNull(),
  sector: text("sector").notNull(),
  status: clientStatusEnum("status").notNull().default("active"),
  contactName: text("contact_name"),
  contactEmail: text("contact_email"),
  contactPhone: text("contact_phone"),
  city: text("city"),
  employeeCount: integer("employee_count"),
  riskLevel: riskLevelEnum("risk_level").notNull().default("medium"),
  leadUserId: uuid("lead_user_id").references(() => users.id, { onDelete: "set null" }),
  contractValue: integer("contract_value"), // minor units per year
  currency: currencyEnum("currency").notNull().default("ILS"),
  monthlyHours: integer("monthly_hours"), // retainer hours
  contractStart: date("contract_start"),
  contractEnd: date("contract_end"),
  notes: text("notes"),
  createdAt: created(),
  updatedAt: updated(),
}, (tb) => [index("clients_status_idx").on(tb.status)]);

/** Who works on which client. Scoped roles only see clients they are a member of. */
export const clientMembers = pgTable("client_members", {
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: created(),
}, (tb) => [primaryKey({ columns: [tb.clientId, tb.userId] })]);

/** Security domains catalog keys live in code (src/lib/domains.ts); per-client maturity here. */
export const clientDomains = pgTable("client_domains", {
  id: id(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  domainKey: text("domain_key").notNull(),
  maturity: integer("maturity").notNull().default(1), // 1..5
  ownerUserId: uuid("owner_user_id").references(() => users.id, { onDelete: "set null" }),
}, (tb) => [uniqueIndex("client_domains_uq").on(tb.clientId, tb.domainKey)]);

/* -------------------------------------------------------- tasks and plans */

export const workPlans = pgTable("work_plans", {
  id: id(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  year: integer("year").notNull(),
  status: planStatusEnum("status").notNull().default("draft"),
  createdAt: created(),
});

export const tasks = pgTable("tasks", {
  id: id(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  planId: uuid("plan_id").references(() => workPlans.id, { onDelete: "set null" }),
  parentId: uuid("parent_id"),
  domainKey: text("domain_key").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  assigneeId: uuid("assignee_id").references(() => users.id, { onDelete: "set null" }),
  status: taskStatusEnum("status").notNull().default("todo"),
  priority: priorityEnum("priority").notNull().default("medium"),
  dueDate: date("due_date"),
  estimateHours: real("estimate_hours"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: created(),
  updatedAt: updated(),
}, (tb) => [index("tasks_client_idx").on(tb.clientId), index("tasks_assignee_idx").on(tb.assigneeId), index("tasks_parent_idx").on(tb.parentId)]);

export const taskComments = pgTable("task_comments", {
  id: id(),
  taskId: uuid("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  body: text("body").notNull(),
  createdAt: created(),
}, (tb) => [index("task_comments_task_idx").on(tb.taskId)]);

/* ------------------------------------------------------ security posture */

export const protectionSystems = pgTable("protection_systems", {
  id: id(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  category: text("category").notNull(), // SIEM, EDR, WAF ... (src/lib/domains.ts)
  vendor: text("vendor"),
  product: text("product"),
  status: systemStatusEnum("status").notNull().default("active"),
  coverage: integer("coverage"), // percent
  renewalDate: date("renewal_date"),
  annualCost: integer("annual_cost"),
  currency: currencyEnum("currency").notNull().default("ILS"),
  notes: text("notes"),
  createdAt: created(),
});

export const risks = pgTable("risks", {
  id: id(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  domainKey: text("domain_key").notNull(),
  likelihood: integer("likelihood").notNull(), // 1..5
  impact: integer("impact").notNull(), // 1..5
  status: riskStatusEnum("status").notNull().default("open"),
  treatment: text("treatment"),
  ownerUserId: uuid("owner_user_id").references(() => users.id, { onDelete: "set null" }),
  dueDate: date("due_date"),
  createdAt: created(),
  updatedAt: updated(),
});

export const compliance = pgTable("compliance", {
  id: id(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  framework: text("framework").notNull(), // key in src/lib/domains.ts
  status: complianceStatusEnum("status").notNull().default("not_started"),
  score: integer("score").notNull().default(0), // percent
  nextAudit: date("next_audit"),
  notes: text("notes"),
}, (tb) => [uniqueIndex("compliance_uq").on(tb.clientId, tb.framework)]);

export const assessments = pgTable("assessments", {
  id: id(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  type: assessmentTypeEnum("type").notNull(),
  title: text("title").notNull(),
  status: assessmentStatusEnum("status").notNull().default("planned"),
  leadUserId: uuid("lead_user_id").references(() => users.id, { onDelete: "set null" }),
  startDate: date("start_date"),
  endDate: date("end_date"),
  critical: integer("critical").notNull().default(0),
  high: integer("high").notNull().default(0),
  medium: integer("medium").notNull().default(0),
  low: integer("low").notNull().default(0),
  price: integer("price"),
  currency: currencyEnum("currency").notNull().default("ILS"),
  createdAt: created(),
});

/* ------------------------------------------------------------ time, money */

export const timeEntries = pgTable("time_entries", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  taskId: uuid("task_id").references(() => tasks.id, { onDelete: "set null" }),
  workDate: date("work_date").notNull(),
  hours: real("hours").notNull(),
  description: text("description").notNull(),
  billable: boolean("billable").notNull().default(true),
  status: timeStatusEnum("status").notNull().default("submitted"),
  approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: created(),
}, (tb) => [index("time_user_date_idx").on(tb.userId, tb.workDate), index("time_client_idx").on(tb.clientId)]);

export const opportunities = pgTable("opportunities", {
  id: id(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  service: text("service").notNull(),
  stage: oppStageEnum("stage").notNull().default("lead"),
  value: integer("value").notNull().default(0),
  currency: currencyEnum("currency").notNull().default("ILS"),
  probability: integer("probability").notNull().default(20),
  expectedClose: date("expected_close"),
  ownerUserId: uuid("owner_user_id").references(() => users.id, { onDelete: "set null" }),
  notes: text("notes"),
  createdAt: created(),
  updatedAt: updated(),
});

/* ------------------------------------------------------------ platform */

export const notifications = pgTable("notifications", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  body: text("body"),
  href: text("href"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: created(),
}, (tb) => [index("notifications_user_idx").on(tb.userId, tb.createdAt)]);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updated(),
});

/** Append-only (trigger in migration 0001). */
export const auditLogs = pgTable("audit_logs", {
  id: id(),
  actorUserId: uuid("actor_user_id"),
  actorLabel: text("actor_label"),
  action: text("action").notNull(),
  targetType: text("target_type"),
  targetId: text("target_id"),
  metadata: jsonb("metadata").notNull().default({}),
  ip: text("ip"),
  userAgent: text("user_agent"),
  createdAt: created(),
}, (tb) => [index("audit_created_idx").on(tb.createdAt)]);

export type User = typeof users.$inferSelect;
export type Client = typeof clients.$inferSelect;
export type Task = typeof tasks.$inferSelect;
