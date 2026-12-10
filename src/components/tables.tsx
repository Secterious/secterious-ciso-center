/**
 * Entity tables shared by the global pages and the client detail tabs.
 * Server components: they build DataTable rows (cells + sort keys + search text).
 */
import Link from "next/link";
import { Pencil } from "lucide-react";
import { AssessmentForm, ComplianceForm, RiskForm, SystemForm } from "@/components/forms";
import { Bar, EnumBadge, Ltr, Person } from "@/components/ui/bits";
import { DataTable } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/modal";
import { Badge } from "@/components/ui/surface";
import type { Dict } from "@/i18n/he";
import type { t } from "@/db";
import { DOMAINS, FRAMEWORKS, label, options, SYSTEM_CATEGORIES } from "@/lib/catalog";
import { fmtDate, fmtMoney, fmtNum, todayIL, type Lang } from "@/lib/format";
import { enumOptions, tableLabels } from "@/lib/view";
import { riskBand, riskScore } from "@/services/data";

type Opt = { id: string; name: string };
type Ctx = { d: Dict; lang: Lang; clients: Opt[]; users: Opt[]; showClient?: boolean };
const prioRank = { low: 1, medium: 2, high: 3, urgent: 4 };
const editIcon = <Pencil className="size-3.5" aria-hidden />;

export function TasksTable({ d, lang, clients, users, showClient = true, tasks }: Ctx & { tasks: (typeof t.tasks.$inferSelect)[] }) {
  const today = todayIL();
  const cname = new Map(clients.map((c) => [c.id, c.name]));
  const uname = new Map(users.map((u) => [u.id, u.name]));
  const subCount = new Map<string, { all: number; done: number }>();
  for (const x of tasks) if (x.parentId) {
    const s = subCount.get(x.parentId) ?? { all: 0, done: 0 };
    s.all++;
    if (x.status === "done") s.done++;
    subCount.set(x.parentId, s);
  }
  const parentTitle = new Map(tasks.map((x) => [x.id, x.title]));
  const rows = tasks.map((x) => {
    const late = x.dueDate && x.dueDate < today && x.status !== "done";
    const sub = subCount.get(x.id);
    return {
      id: x.id,
      href: `/tasks/${x.id}`,
      text: [x.title, cname.get(x.clientId), label(DOMAINS, x.domainKey, lang), x.assigneeId ? uname.get(x.assigneeId) : "", x.description].join(" "),
      facets: { status: x.status, client: x.clientId, domain: x.domainKey, assignee: x.assigneeId ?? "", priority: x.priority },
      sort: { title: x.title, client: cname.get(x.clientId) ?? "", domain: label(DOMAINS, x.domainKey, lang), assignee: x.assigneeId ? uname.get(x.assigneeId) ?? null : null, status: x.status, priority: prioRank[x.priority], due: x.dueDate },
      cells: {
        title: (
          <span className="flex flex-col">
            {x.parentId && <span className="text-[11px] font-normal text-faint">↳ {parentTitle.get(x.parentId) ?? d.fields.parentTask}</span>}
            <span dir="auto">{x.title}</span>
            {sub && <span className="text-[11px] font-normal text-muted">{d.tasks.subtasks}: <Ltr>{sub.done}/{sub.all}</Ltr></span>}
          </span>
        ),
        client: <span className="text-muted">{cname.get(x.clientId)}</span>,
        domain: <span className="text-[13px]">{label(DOMAINS, x.domainKey, lang)}</span>,
        assignee: <Person name={x.assigneeId ? uname.get(x.assigneeId) : null} />,
        status: <EnumBadge kind="taskStatus" value={x.status} labels={d.enums.taskStatus} />,
        priority: <EnumBadge kind="priority" value={x.priority} labels={d.enums.priority} dot={false} />,
        due: <span className={`tabular ${late ? "font-semibold text-danger" : ""}`}>{fmtDate(x.dueDate)}</span>,
      },
    };
  });
  return (
    <DataTable
      lang={lang}
      labels={tableLabels(d)}
      initialSort={{ key: "due", dir: "asc" }}
      columns={[
        { key: "title", label: d.fields.task },
        ...(showClient ? [{ key: "client", label: d.fields.client }] : []),
        { key: "domain", label: d.fields.domain },
        { key: "assignee", label: d.fields.assignee },
        { key: "status", label: d.fields.status },
        { key: "priority", label: d.fields.priority },
        { key: "due", label: d.fields.dueDate },
      ]}
      rows={rows}
      filters={[
        { key: "status", label: d.fields.status, options: enumOptions(d.enums.taskStatus) },
        ...(showClient ? [{ key: "client", label: d.fields.client, options: clients.map((c) => ({ value: c.id, label: c.name })) }] : []),
        { key: "domain", label: d.fields.domain, options: options(DOMAINS, lang) },
        { key: "assignee", label: d.fields.assignee, options: users.map((u) => ({ value: u.id, label: u.name })) },
        { key: "priority", label: d.fields.priority, options: enumOptions(d.enums.priority) },
      ]}
    />
  );
}

export function SystemsTable({ d, lang, clients, showClient = true, systems, canEdit, finance }: Ctx & { systems: (typeof t.protectionSystems.$inferSelect)[]; canEdit: boolean; finance: boolean }) {
  const cname = new Map(clients.map((c) => [c.id, c.name]));
  const today = todayIL();
  return (
    <DataTable
      lang={lang}
      labels={tableLabels(d)}
      initialSort={{ key: "renewal", dir: "asc" }}
      columns={[
        { key: "category", label: d.fields.category },
        ...(showClient ? [{ key: "client", label: d.fields.client }] : []),
        { key: "product", label: d.fields.product },
        { key: "status", label: d.fields.status },
        { key: "coverage", label: d.fields.coverage },
        { key: "renewal", label: d.fields.renewal },
        ...(finance ? [{ key: "cost", label: d.fields.annualCost }] : []),
        ...(canEdit ? [{ key: "edit", label: "", sortable: false }] : []),
      ]}
      rows={systems.map((s) => ({
        id: s.id,
        text: [s.category, label(SYSTEM_CATEGORIES, s.category, lang), s.vendor, s.product, cname.get(s.clientId)].join(" "),
        facets: { category: s.category, status: s.status, client: s.clientId },
        sort: { category: s.category, client: cname.get(s.clientId) ?? "", product: `${s.vendor ?? ""} ${s.product ?? ""}`, status: s.status, coverage: s.coverage, renewal: s.renewalDate, cost: s.annualCost },
        cells: {
          category: <span className="font-medium">{label(SYSTEM_CATEGORIES, s.category, lang)}</span>,
          client: <Link href={`/clients/${s.clientId}?tab=posture`} className="text-muted hover:text-primary">{cname.get(s.clientId)}</Link>,
          product: s.vendor ? <bdi>{s.vendor} {s.product}</bdi> : <span className="text-faint">–</span>,
          status: <EnumBadge kind="systemStatus" value={s.status} labels={d.enums.systemStatus} />,
          coverage: s.coverage != null ? <span className="flex min-w-24 items-center gap-2"><Bar value={s.coverage} max={100} tone={s.coverage >= 85 ? "success" : s.coverage >= 50 ? "warning" : "danger"} /><Ltr className="text-xs text-muted">{s.coverage}%</Ltr></span> : "–",
          renewal: <span className={`tabular ${s.renewalDate && s.renewalDate <= today ? "text-danger" : ""}`}>{fmtDate(s.renewalDate)}</span>,
          cost: <Ltr>{fmtMoney(s.annualCost, s.currency, lang)}</Ltr>,
          edit: (
            <Modal trigger={editIcon} title={d.common.edit} variant="ghost" size="sm" wide closeLabel={d.common.close}>
              <SystemForm d={d} lang={lang} clients={clients} clientId={s.clientId} sys={s} />
            </Modal>
          ),
        },
      }))}
      filters={[
        { key: "category", label: d.fields.category, options: options(SYSTEM_CATEGORIES, lang) },
        { key: "status", label: d.fields.status, options: enumOptions(d.enums.systemStatus) },
        ...(showClient ? [{ key: "client", label: d.fields.client, options: clients.map((c) => ({ value: c.id, label: c.name })) }] : []),
      ]}
    />
  );
}

export function RisksTable({ d, lang, clients, users, showClient = true, risks, canEdit }: Ctx & { risks: (typeof t.risks.$inferSelect)[]; canEdit: boolean }) {
  const cname = new Map(clients.map((c) => [c.id, c.name]));
  const uname = new Map(users.map((u) => [u.id, u.name]));
  return (
    <DataTable
      lang={lang}
      labels={tableLabels(d)}
      initialSort={{ key: "score", dir: "desc" }}
      columns={[
        { key: "title", label: d.fields.title },
        ...(showClient ? [{ key: "client", label: d.fields.client }] : []),
        { key: "domain", label: d.fields.domain },
        { key: "score", label: d.fields.score },
        { key: "status", label: d.fields.status },
        { key: "owner", label: d.fields.owner },
        { key: "treatment", label: d.fields.treatment },
        { key: "due", label: d.fields.dueDate },
        ...(canEdit ? [{ key: "edit", label: "", sortable: false }] : []),
      ]}
      rows={risks.map((r) => {
        const score = riskScore(r);
        const band = riskBand(score);
        return {
          id: r.id,
          text: [r.title, cname.get(r.clientId), label(DOMAINS, r.domainKey, lang), r.treatment, r.ownerUserId ? uname.get(r.ownerUserId) : ""].join(" "),
          facets: { status: r.status, band, client: r.clientId, domain: r.domainKey },
          sort: { title: r.title, client: cname.get(r.clientId) ?? "", domain: label(DOMAINS, r.domainKey, lang), score, status: r.status, owner: r.ownerUserId ? uname.get(r.ownerUserId) ?? null : null, due: r.dueDate, treatment: r.treatment },
          cells: {
            title: <span dir="auto" className="font-medium">{r.title}</span>,
            client: <span className="text-muted">{cname.get(r.clientId)}</span>,
            domain: <span className="text-[13px]">{label(DOMAINS, r.domainKey, lang)}</span>,
            score: <span className="inline-flex items-center gap-1.5"><Badge tone={band === "low" ? "success" : band === "medium" ? "warning" : "danger"}><Ltr>{score}</Ltr></Badge><span className="text-xs text-muted">{d.enums.riskLevel[band]}</span></span>,
            status: <EnumBadge kind="riskStatus" value={r.status} labels={d.enums.riskStatus} />,
            owner: <Person name={r.ownerUserId ? uname.get(r.ownerUserId) : null} />,
            treatment: <span className="line-clamp-2 max-w-64 text-[13px] text-muted" dir="auto">{r.treatment ?? "–"}</span>,
            due: <span className="tabular">{fmtDate(r.dueDate)}</span>,
            edit: (
              <Modal trigger={editIcon} title={d.common.edit} variant="ghost" size="sm" wide closeLabel={d.common.close}>
                <RiskForm d={d} lang={lang} clients={clients} users={users} clientId={r.clientId} risk={r} />
              </Modal>
            ),
          },
        };
      })}
      filters={[
        { key: "band", label: d.fields.riskLevel, options: enumOptions(d.enums.riskLevel) },
        { key: "status", label: d.fields.status, options: enumOptions(d.enums.riskStatus) },
        ...(showClient ? [{ key: "client", label: d.fields.client, options: clients.map((c) => ({ value: c.id, label: c.name })) }] : []),
        { key: "domain", label: d.fields.domain, options: options(DOMAINS, lang) },
      ]}
    />
  );
}

export function ComplianceTable({ d, lang, clients, showClient = true, rows, canEdit }: Ctx & { rows: (typeof t.compliance.$inferSelect)[]; canEdit: boolean }) {
  const cname = new Map(clients.map((c) => [c.id, c.name]));
  return (
    <DataTable
      lang={lang}
      labels={tableLabels(d)}
      dense
      initialSort={{ key: "score", dir: "asc" }}
      columns={[
        { key: "framework", label: d.fields.framework },
        ...(showClient ? [{ key: "client", label: d.fields.client }] : []),
        { key: "status", label: d.fields.status },
        { key: "score", label: d.fields.score },
        { key: "audit", label: d.fields.nextAudit },
        ...(canEdit ? [{ key: "edit", label: "", sortable: false }] : []),
      ]}
      rows={rows.map((c) => ({
        id: c.id,
        text: [label(FRAMEWORKS, c.framework, lang), cname.get(c.clientId)].join(" "),
        facets: { status: c.status, framework: c.framework, client: c.clientId },
        sort: { framework: label(FRAMEWORKS, c.framework, lang), client: cname.get(c.clientId) ?? "", status: c.status, score: c.score, audit: c.nextAudit },
        cells: {
          framework: <span className="font-medium">{label(FRAMEWORKS, c.framework, lang)}</span>,
          client: <span className="text-muted">{cname.get(c.clientId)}</span>,
          status: <EnumBadge kind="complianceStatus" value={c.status} labels={d.enums.complianceStatus} />,
          score: <span className="flex min-w-28 items-center gap-2"><Bar value={c.score} max={100} tone={c.score >= 85 ? "success" : c.score >= 60 ? "warning" : "danger"} /><Ltr className="text-xs text-muted">{c.score}%</Ltr></span>,
          audit: <span className="tabular">{fmtDate(c.nextAudit)}</span>,
          edit: (
            <Modal trigger={editIcon} title={d.common.edit} variant="ghost" size="sm" closeLabel={d.common.close}>
              <ComplianceForm d={d} lang={lang} clients={clients} clientId={c.clientId} row={c} />
            </Modal>
          ),
        },
      }))}
      filters={[
        { key: "framework", label: d.fields.framework, options: options(FRAMEWORKS, lang) },
        { key: "status", label: d.fields.status, options: enumOptions(d.enums.complianceStatus) },
      ]}
    />
  );
}

export function AssessmentsTable({ d, lang, clients, users, showClient = true, rows, canEdit, finance }: Ctx & { rows: (typeof t.assessments.$inferSelect)[]; canEdit: boolean; finance: boolean }) {
  const cname = new Map(clients.map((c) => [c.id, c.name]));
  const uname = new Map(users.map((u) => [u.id, u.name]));
  const sev = (n: number, tone: "danger" | "warning" | "primary" | "neutral") => <Badge tone={tone} className="min-w-6 justify-center"><Ltr>{n}</Ltr></Badge>;
  return (
    <DataTable
      lang={lang}
      labels={tableLabels(d)}
      initialSort={{ key: "start", dir: "desc" }}
      columns={[
        { key: "title", label: d.fields.title },
        ...(showClient ? [{ key: "client", label: d.fields.client }] : []),
        { key: "type", label: d.fields.type },
        { key: "status", label: d.fields.status },
        { key: "lead", label: d.fields.lead },
        { key: "start", label: d.fields.startDate },
        { key: "findings", label: `${d.fields.findings} (${d.fields.critical} / ${d.fields.high} / ${d.fields.medium} / ${d.fields.low})` },
        ...(finance ? [{ key: "price", label: d.fields.price }] : []),
        ...(canEdit ? [{ key: "edit", label: "", sortable: false }] : []),
      ]}
      rows={rows.map((a) => ({
        id: a.id,
        text: [a.title, cname.get(a.clientId), d.enums.assessmentType[a.type], a.leadUserId ? uname.get(a.leadUserId) : ""].join(" "),
        facets: { type: a.type, status: a.status, client: a.clientId },
        sort: { title: a.title, client: cname.get(a.clientId) ?? "", type: d.enums.assessmentType[a.type], status: a.status, lead: a.leadUserId ? uname.get(a.leadUserId) ?? null : null, start: a.startDate, findings: a.critical * 1000 + a.high * 100 + a.medium * 10 + a.low, price: a.price },
        cells: {
          title: <span dir="auto" className="font-medium">{a.title}</span>,
          client: <span className="text-muted">{cname.get(a.clientId)}</span>,
          type: <span className="text-[13px]">{d.enums.assessmentType[a.type]}</span>,
          status: <EnumBadge kind="assessmentStatus" value={a.status} labels={d.enums.assessmentStatus} />,
          lead: <Person name={a.leadUserId ? uname.get(a.leadUserId) : null} />,
          start: <span className="tabular">{fmtDate(a.startDate)}</span>,
          findings: <span className="inline-flex gap-1">{sev(a.critical, "danger")}{sev(a.high, "warning")}{sev(a.medium, "primary")}{sev(a.low, "neutral")}</span>,
          price: <Ltr>{fmtMoney(a.price, a.currency, lang)}</Ltr>,
          edit: (
            <Modal trigger={editIcon} title={d.common.edit} variant="ghost" size="sm" wide closeLabel={d.common.close}>
              <AssessmentForm d={d} clients={clients} users={users} clientId={a.clientId} finance={finance} row={a} />
            </Modal>
          ),
        },
      }))}
      filters={[
        { key: "type", label: d.fields.type, options: enumOptions(d.enums.assessmentType) },
        { key: "status", label: d.fields.status, options: enumOptions(d.enums.assessmentStatus) },
        ...(showClient ? [{ key: "client", label: d.fields.client, options: clients.map((c) => ({ value: c.id, label: c.name })) }] : []),
      ]}
    />
  );
}

export function TimeTable({ d, lang, clients, users, showClient = true, rows, showUser, tasks }: Ctx & { rows: (typeof t.timeEntries.$inferSelect)[]; showUser: boolean; tasks: Map<string, string> }) {
  const cname = new Map(clients.map((c) => [c.id, c.name]));
  const uname = new Map(users.map((u) => [u.id, u.name]));
  return (
    <DataTable
      lang={lang}
      labels={tableLabels(d)}
      dense
      initialSort={{ key: "date", dir: "desc" }}
      columns={[
        { key: "date", label: d.fields.date },
        ...(showUser ? [{ key: "user", label: d.time.employee }] : []),
        ...(showClient ? [{ key: "client", label: d.fields.client }] : []),
        { key: "desc", label: d.fields.description },
        { key: "hours", label: d.fields.hours },
        { key: "billable", label: d.fields.billable },
        { key: "status", label: d.fields.status },
      ]}
      rows={rows.map((e) => ({
        id: e.id,
        text: [e.description, cname.get(e.clientId), uname.get(e.userId), e.taskId ? tasks.get(e.taskId) : ""].join(" "),
        facets: { status: e.status, client: e.clientId, user: e.userId },
        sort: { date: e.workDate, user: uname.get(e.userId) ?? "", client: cname.get(e.clientId) ?? "", desc: e.description, hours: e.hours, billable: e.billable ? 1 : 0, status: e.status },
        cells: {
          date: <span className="tabular">{fmtDate(e.workDate)}</span>,
          user: <Person name={uname.get(e.userId)} />,
          client: <span className="text-muted">{cname.get(e.clientId)}</span>,
          desc: <span className="flex flex-col"><span dir="auto">{e.description}</span>{e.taskId && tasks.get(e.taskId) && <span className="text-[11px] text-faint" dir="auto">{tasks.get(e.taskId)}</span>}</span>,
          hours: <Ltr className="font-medium">{fmtNum(e.hours, lang, 2)}</Ltr>,
          billable: e.billable ? d.common.yes : d.common.no,
          status: <EnumBadge kind="timeStatus" value={e.status} labels={d.enums.timeStatus} />,
        },
      }))}
      filters={[
        { key: "status", label: d.fields.status, options: enumOptions(d.enums.timeStatus) },
        ...(showClient ? [{ key: "client", label: d.fields.client, options: clients.map((c) => ({ value: c.id, label: c.name })) }] : []),
        ...(showUser ? [{ key: "user", label: d.time.employee, options: users.map((u) => ({ value: u.id, label: u.name })) }] : []),
      ]}
    />
  );
}
