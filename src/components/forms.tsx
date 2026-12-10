/**
 * Entity forms. Server components that render inside a client ActionForm, so labels come
 * straight from the dictionary and option lists are already scoped by the caller.
 */
import { ActionForm } from "@/components/ui/action-form";
import { DateInput } from "@/components/ui/date-input";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Submit } from "@/components/ui/submit";
import type { Dict } from "@/i18n/he";
import { DOMAINS, FRAMEWORKS, options, SERVICES, SYSTEM_CATEGORIES } from "@/lib/catalog";
import { CURRENCIES, CURRENCY_SYMBOL, todayIL, type Lang } from "@/lib/format";
import {
  saveAssessmentAction, saveClientAction, saveComplianceAction, saveOpportunityAction, savePlanAction, saveRiskAction, saveSystemAction, saveTaskAction, saveTimeAction,
} from "@/app/actions/crud";

type Opt = { id: string; name: string };
const grid = "grid grid-cols-1 gap-3.5 sm:grid-cols-2";

function ClientSelect({ d, clients, value }: { d: Dict; clients: Opt[]; value?: string }) {
  if (value) return <input type="hidden" name="clientId" value={value} />;
  return (
    <Field label={d.fields.client} required>
      <Select name="clientId" required defaultValue="">
        <option value="" disabled>{d.fields.client}</option>
        {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
    </Field>
  );
}

function PeopleSelect({ name, label, users, value, d }: { name: string; label: string; users: Opt[]; value?: string | null; d: Dict }) {
  return (
    <Field label={label}>
      <Select name={name} defaultValue={value ?? ""}>
        <option value="">{d.common.unassigned}</option>
        {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
      </Select>
    </Field>
  );
}

function CurrencySelect({ d, value }: { d: Dict; value?: string }) {
  return (
    <Field label={d.fields.currency}>
      <Select name="currency" defaultValue={value ?? "ILS"}>
        {CURRENCIES.map((c) => <option key={c} value={c}>{CURRENCY_SYMBOL[c]} {c}</option>)}
      </Select>
    </Field>
  );
}

function Enum({ name, label, values, labels, value, required }: { name: string; label: string; values: string[]; labels: Record<string, string>; value?: string | null; required?: boolean }) {
  return (
    <Field label={label} required={required}>
      <Select name={name} defaultValue={value ?? values[0]}>
        {values.map((v) => <option key={v} value={v}>{labels[v] ?? v}</option>)}
      </Select>
    </Field>
  );
}

export function TaskForm({ d, lang, clients, users, plans = [], clientId, parentId, task, domainKey }: {
  d: Dict; lang: Lang; clients: Opt[]; users: Opt[]; plans?: { id: string; title: string }[]; clientId?: string; parentId?: string;
  domainKey?: string;
  task?: { id: string; title: string; description: string | null; domainKey: string; assigneeId: string | null; status: string; priority: string; dueDate: string | null; estimateHours: number | null; planId: string | null };
}) {
  return (
    <ActionForm action={saveTaskAction} className="flex flex-col gap-3.5" savedLabel={d.common.saved}>
      {task && <input type="hidden" name="id" value={task.id} />}
      {parentId && <input type="hidden" name="parentId" value={parentId} />}
      <ClientSelect d={d} clients={clients} value={clientId} />
      <Field label={d.fields.title} required><Input name="title" required defaultValue={task?.title} dir="auto" /></Field>
      <Field label={d.fields.description}><Textarea name="description" defaultValue={task?.description ?? ""} dir="auto" /></Field>
      <div className={grid}>
        <Enum name="domainKey" label={d.fields.domain} values={Object.keys(DOMAINS)} labels={Object.fromEntries(options(DOMAINS, lang).map((o) => [o.value, o.label]))} value={task?.domainKey ?? domainKey} />
        <PeopleSelect name="assigneeId" label={d.fields.assignee} users={users} value={task?.assigneeId} d={d} />
        <Enum name="status" label={d.fields.status} values={Object.keys(d.enums.taskStatus)} labels={d.enums.taskStatus} value={task?.status} />
        <Enum name="priority" label={d.fields.priority} values={Object.keys(d.enums.priority)} labels={d.enums.priority} value={task?.priority ?? "medium"} />
        <Field label={d.fields.dueDate} hint={d.common.dateHint}><DateInput name="dueDate" defaultValue={task?.dueDate} /></Field>
        <Field label={d.fields.estimate}><Input name="estimateHours" type="number" min={0} step={0.5} defaultValue={task?.estimateHours ?? ""} dir="ltr" /></Field>
        {plans.length > 0 && (
          <Field label={d.fields.plan} className="sm:col-span-2">
            <Select name="planId" defaultValue={task?.planId ?? ""}>
              <option value="">{d.common.none}</option>
              {plans.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </Select>
          </Field>
        )}
      </div>
      <div className="flex justify-end"><Submit>{d.common.save}</Submit></div>
    </ActionForm>
  );
}

export function ClientForm({ d, users, client, status = "active" }: {
  d: Dict; users: Opt[]; status?: "active" | "prospect";
  client?: { id: string; name: string; sector: string; status: string; city: string | null; employeeCount: number | null; riskLevel: string; leadUserId: string | null; contractValue: number | null; currency: string; monthlyHours: number | null; contractStart: string | null; contractEnd: string | null; contactName: string | null; contactEmail: string | null; contactPhone: string | null; notes: string | null };
}) {
  return (
    <ActionForm action={saveClientAction} className="flex flex-col gap-3.5" savedLabel={d.common.saved}>
      {client && <input type="hidden" name="id" value={client.id} />}
      <div className={grid}>
        <Field label={d.fields.name} required><Input name="name" required defaultValue={client?.name} dir="auto" /></Field>
        <Field label={d.fields.sector} required><Input name="sector" required defaultValue={client?.sector} dir="auto" /></Field>
        <Enum name="status" label={d.fields.status} values={Object.keys(d.enums.clientStatus)} labels={d.enums.clientStatus} value={client?.status ?? status} />
        <Enum name="riskLevel" label={d.fields.riskLevel} values={Object.keys(d.enums.riskLevel)} labels={d.enums.riskLevel} value={client?.riskLevel ?? "medium"} />
        <Field label={d.fields.city}><Input name="city" defaultValue={client?.city ?? ""} dir="auto" /></Field>
        <Field label={d.fields.employees}><Input name="employeeCount" type="number" min={0} defaultValue={client?.employeeCount ?? ""} dir="ltr" /></Field>
        <PeopleSelect name="leadUserId" label={d.fields.lead} users={users} value={client?.leadUserId} d={d} />
        <Field label={d.fields.monthlyHours}><Input name="monthlyHours" type="number" min={0} defaultValue={client?.monthlyHours ?? ""} dir="ltr" /></Field>
        <Field label={d.fields.contractValue}><Input name="contractValue" type="number" min={0} step={1} defaultValue={client?.contractValue != null ? client.contractValue / 100 : ""} dir="ltr" /></Field>
        <CurrencySelect d={d} value={client?.currency} />
        <Field label={d.fields.contractStart} hint={d.common.dateHint}><DateInput name="contractStart" defaultValue={client?.contractStart} /></Field>
        <Field label={d.fields.contractEnd} hint={d.common.dateHint}><DateInput name="contractEnd" defaultValue={client?.contractEnd} /></Field>
        <Field label={d.fields.contact}><Input name="contactName" defaultValue={client?.contactName ?? ""} dir="auto" /></Field>
        <Field label={d.fields.contactEmail}><Input name="contactEmail" type="email" defaultValue={client?.contactEmail ?? ""} dir="ltr" /></Field>
        <Field label={d.fields.contactPhone}><Input name="contactPhone" type="tel" defaultValue={client?.contactPhone ?? ""} dir="ltr" /></Field>
      </div>
      <Field label={d.fields.notes}><Textarea name="notes" defaultValue={client?.notes ?? ""} dir="auto" /></Field>
      <div className="flex justify-end"><Submit>{d.common.save}</Submit></div>
    </ActionForm>
  );
}

export function SystemForm({ d, lang, clients, clientId, sys }: { d: Dict; lang: Lang; clients: Opt[]; clientId?: string; sys?: { id: string; category: string; vendor: string | null; product: string | null; status: string; coverage: number | null; renewalDate: string | null; annualCost: number | null; currency: string; notes: string | null } }) {
  return (
    <ActionForm action={saveSystemAction} className="flex flex-col gap-3.5" savedLabel={d.common.saved}>
      {sys && <input type="hidden" name="id" value={sys.id} />}
      <ClientSelect d={d} clients={clients} value={clientId} />
      <div className={grid}>
        <Enum name="category" label={d.fields.category} values={Object.keys(SYSTEM_CATEGORIES)} labels={Object.fromEntries(options(SYSTEM_CATEGORIES, lang).map((o) => [o.value, o.label]))} value={sys?.category} />
        <Enum name="status" label={d.fields.status} values={Object.keys(d.enums.systemStatus)} labels={d.enums.systemStatus} value={sys?.status} />
        <Field label={d.fields.vendor}><Input name="vendor" defaultValue={sys?.vendor ?? ""} dir="auto" /></Field>
        <Field label={d.fields.product}><Input name="product" defaultValue={sys?.product ?? ""} dir="auto" /></Field>
        <Field label={`${d.fields.coverage} (%)`}><Input name="coverage" type="number" min={0} max={100} defaultValue={sys?.coverage ?? ""} dir="ltr" /></Field>
        <Field label={d.fields.renewal} hint={d.common.dateHint}><DateInput name="renewalDate" defaultValue={sys?.renewalDate} /></Field>
        <Field label={d.fields.annualCost}><Input name="annualCost" type="number" min={0} defaultValue={sys?.annualCost != null ? sys.annualCost / 100 : ""} dir="ltr" /></Field>
        <CurrencySelect d={d} value={sys?.currency} />
      </div>
      <Field label={d.fields.notes}><Textarea name="notes" defaultValue={sys?.notes ?? ""} dir="auto" /></Field>
      <div className="flex justify-end"><Submit>{d.common.save}</Submit></div>
    </ActionForm>
  );
}

export function RiskForm({ d, lang, clients, users, clientId, risk }: { d: Dict; lang: Lang; clients: Opt[]; users: Opt[]; clientId?: string; risk?: { id: string; title: string; domainKey: string; likelihood: number; impact: number; status: string; treatment: string | null; ownerUserId: string | null; dueDate: string | null } }) {
  const scale = ["1", "2", "3", "4", "5"];
  const scaleLabels = Object.fromEntries(scale.map((s) => [s, s]));
  return (
    <ActionForm action={saveRiskAction} className="flex flex-col gap-3.5" savedLabel={d.common.saved}>
      {risk && <input type="hidden" name="id" value={risk.id} />}
      <ClientSelect d={d} clients={clients} value={clientId} />
      <Field label={d.fields.title} required><Input name="title" required defaultValue={risk?.title} dir="auto" /></Field>
      <div className={grid}>
        <Enum name="domainKey" label={d.fields.domain} values={Object.keys(DOMAINS)} labels={Object.fromEntries(options(DOMAINS, lang).map((o) => [o.value, o.label]))} value={risk?.domainKey} />
        <Enum name="status" label={d.fields.status} values={Object.keys(d.enums.riskStatus)} labels={d.enums.riskStatus} value={risk?.status} />
        <Enum name="likelihood" label={`${d.fields.likelihood} (1-5)`} values={scale} labels={scaleLabels} value={String(risk?.likelihood ?? 3)} />
        <Enum name="impact" label={`${d.fields.impact} (1-5)`} values={scale} labels={scaleLabels} value={String(risk?.impact ?? 3)} />
        <PeopleSelect name="ownerUserId" label={d.fields.owner} users={users} value={risk?.ownerUserId} d={d} />
        <Field label={d.fields.dueDate} hint={d.common.dateHint}><DateInput name="dueDate" defaultValue={risk?.dueDate} /></Field>
      </div>
      <Field label={d.fields.treatment}><Textarea name="treatment" defaultValue={risk?.treatment ?? ""} dir="auto" /></Field>
      <div className="flex justify-end"><Submit>{d.common.save}</Submit></div>
    </ActionForm>
  );
}

export function ComplianceForm({ d, lang, clients, clientId, row }: { d: Dict; lang: Lang; clients: Opt[]; clientId?: string; row?: { framework: string; status: string; score: number; nextAudit: string | null; notes: string | null } }) {
  return (
    <ActionForm action={saveComplianceAction} className="flex flex-col gap-3.5" savedLabel={d.common.saved}>
      <ClientSelect d={d} clients={clients} value={clientId} />
      <div className={grid}>
        <Enum name="framework" label={d.fields.framework} values={Object.keys(FRAMEWORKS)} labels={Object.fromEntries(options(FRAMEWORKS, lang).map((o) => [o.value, o.label]))} value={row?.framework} />
        <Enum name="status" label={d.fields.status} values={Object.keys(d.enums.complianceStatus)} labels={d.enums.complianceStatus} value={row?.status} />
        <Field label={`${d.fields.score} (%)`}><Input name="score" type="number" min={0} max={100} defaultValue={row?.score ?? 0} dir="ltr" /></Field>
        <Field label={d.fields.nextAudit} hint={d.common.dateHint}><DateInput name="nextAudit" defaultValue={row?.nextAudit} /></Field>
      </div>
      <Field label={d.fields.notes}><Textarea name="notes" defaultValue={row?.notes ?? ""} dir="auto" /></Field>
      <div className="flex justify-end"><Submit>{d.common.save}</Submit></div>
    </ActionForm>
  );
}

export function AssessmentForm({ d, clients, users, clientId, finance, row }: { d: Dict; clients: Opt[]; users: Opt[]; clientId?: string; finance: boolean; row?: { id: string; type: string; title: string; status: string; leadUserId: string | null; startDate: string | null; endDate: string | null; critical: number; high: number; medium: number; low: number; price: number | null; currency: string } }) {
  return (
    <ActionForm action={saveAssessmentAction} className="flex flex-col gap-3.5" savedLabel={d.common.saved}>
      {row && <input type="hidden" name="id" value={row.id} />}
      <ClientSelect d={d} clients={clients} value={clientId} />
      <Field label={d.fields.title} required><Input name="title" required defaultValue={row?.title} dir="auto" /></Field>
      <div className={grid}>
        <Enum name="type" label={d.fields.type} values={Object.keys(d.enums.assessmentType)} labels={d.enums.assessmentType} value={row?.type} />
        <Enum name="status" label={d.fields.status} values={Object.keys(d.enums.assessmentStatus)} labels={d.enums.assessmentStatus} value={row?.status} />
        <PeopleSelect name="leadUserId" label={d.fields.lead} users={users} value={row?.leadUserId} d={d} />
        <div />
        <Field label={d.fields.startDate} hint={d.common.dateHint}><DateInput name="startDate" defaultValue={row?.startDate} /></Field>
        <Field label={d.fields.endDate} hint={d.common.dateHint}><DateInput name="endDate" defaultValue={row?.endDate} /></Field>
      </div>
      <fieldset className="grid grid-cols-4 gap-2">
        <legend className="mb-1.5 text-[13px] font-medium">{d.fields.findings}</legend>
        {(["critical", "high", "medium", "low"] as const).map((k) => (
          <Field key={k} label={d.fields[k]}><Input name={k} type="number" min={0} defaultValue={row?.[k] ?? 0} dir="ltr" /></Field>
        ))}
      </fieldset>
      {finance && (
        <div className={grid}>
          <Field label={d.fields.price}><Input name="price" type="number" min={0} defaultValue={row?.price != null ? row.price / 100 : ""} dir="ltr" /></Field>
          <CurrencySelect d={d} value={row?.currency} />
        </div>
      )}
      <div className="flex justify-end"><Submit>{d.common.save}</Submit></div>
    </ActionForm>
  );
}

export function TimeForm({ d, clients, tasks, clientId, compact }: { d: Dict; clients: Opt[]; tasks: { id: string; title: string; clientId: string }[]; clientId?: string; compact?: boolean }) {
  return (
    <ActionForm action={saveTimeAction} className="flex flex-col gap-3.5" savedLabel={d.common.saved} reset>
      <div className={compact ? "grid grid-cols-1 gap-3.5" : grid}>
        <ClientSelect d={d} clients={clients} value={clientId} />
        <Field label={d.fields.task}>
          <Select name="taskId" defaultValue="">
            <option value="">{d.common.none}</option>
            {clients.map((c) => {
              const ts = tasks.filter((x) => x.clientId === c.id);
              if (!ts.length) return null;
              return <optgroup key={c.id} label={c.name}>{ts.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</optgroup>;
            })}
          </Select>
        </Field>
        <Field label={d.fields.date} hint={d.common.dateHint} required><DateInput name="workDate" defaultValue={todayIL()} required /></Field>
        <Field label={d.fields.hours} required><Input name="hours" type="number" min={0.25} max={24} step={0.25} required dir="ltr" /></Field>
      </div>
      <Field label={d.fields.description} required><Input name="description" required dir="auto" /></Field>
      <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="billable" defaultChecked className="size-4 accent-[var(--primary)]" /> {d.fields.billable}</label>
      <div className="flex justify-end"><Submit>{d.time.report}</Submit></div>
    </ActionForm>
  );
}

export function OpportunityForm({ d, lang, clients, users, clientId, row }: { d: Dict; lang: Lang; clients: Opt[]; users: Opt[]; clientId?: string; row?: { id: string; title: string; service: string; stage: string; value: number; currency: string; probability: number; expectedClose: string | null; ownerUserId: string | null; notes: string | null } }) {
  return (
    <ActionForm action={saveOpportunityAction} className="flex flex-col gap-3.5" savedLabel={d.common.saved}>
      {row && <input type="hidden" name="id" value={row.id} />}
      <ClientSelect d={d} clients={clients} value={clientId} />
      <Field label={d.fields.title} required><Input name="title" required defaultValue={row?.title} dir="auto" /></Field>
      <div className={grid}>
        <Enum name="service" label={d.fields.service} values={Object.keys(SERVICES)} labels={Object.fromEntries(options(SERVICES, lang).map((o) => [o.value, o.label]))} value={row?.service} />
        <Enum name="stage" label={d.fields.stage} values={Object.keys(d.enums.oppStage)} labels={d.enums.oppStage} value={row?.stage} />
        <Field label={d.fields.value}><Input name="value" type="number" min={0} defaultValue={row ? row.value / 100 : ""} dir="ltr" /></Field>
        <CurrencySelect d={d} value={row?.currency} />
        <Field label={`${d.fields.probability} (%)`}><Input name="probability" type="number" min={0} max={100} defaultValue={row?.probability ?? 20} dir="ltr" /></Field>
        <Field label={d.fields.expectedClose} hint={d.common.dateHint}><DateInput name="expectedClose" defaultValue={row?.expectedClose} /></Field>
        <PeopleSelect name="ownerUserId" label={d.fields.owner} users={users} value={row?.ownerUserId} d={d} />
      </div>
      <Field label={d.fields.notes}><Textarea name="notes" defaultValue={row?.notes ?? ""} dir="auto" /></Field>
      <div className="flex justify-end"><Submit>{d.common.save}</Submit></div>
    </ActionForm>
  );
}

export function PlanForm({ d, clients, clientId }: { d: Dict; clients: Opt[]; clientId?: string }) {
  return (
    <ActionForm action={savePlanAction} className="flex flex-col gap-3.5" savedLabel={d.common.saved}>
      <ClientSelect d={d} clients={clients} value={clientId} />
      <Field label={d.fields.title} required><Input name="title" required dir="auto" /></Field>
      <div className={grid}>
        <Field label={d.fields.year} required><Input name="year" type="number" required defaultValue={Number(todayIL().slice(0, 4)) + 1} dir="ltr" /></Field>
        <Enum name="status" label={d.fields.status} values={Object.keys(d.enums.planStatus)} labels={d.enums.planStatus} />
      </div>
      <div className="flex justify-end"><Submit>{d.common.save}</Submit></div>
    </ActionForm>
  );
}
