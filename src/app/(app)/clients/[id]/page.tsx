import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Plus, UserMinus } from "lucide-react";
import { setDomainAction, setMemberAction } from "@/app/actions/crud";
import { AssessmentForm, ClientForm, ComplianceForm, PlanForm, RiskForm, SystemForm, TaskForm, TimeForm } from "@/components/forms";
import { AssessmentsTable, ComplianceTable, RisksTable, SystemsTable, TasksTable, TimeTable } from "@/components/tables";
import { ActionForm } from "@/components/ui/action-form";
import { Bar, EnumBadge, Kpi, Ltr, Person } from "@/components/ui/bits";
import { Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { Submit } from "@/components/ui/submit";
import { Card, CardHeader, PageHeader } from "@/components/ui/surface";
import { Tabs } from "@/components/ui/tabs";
import { DOMAINS, label } from "@/lib/catalog";
import { fmtDate, fmtMoney, fmtNum, todayIL } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import {
  clientDomains, clientMembers, getClient, listAssessments, listCompliance, listPlans, listRisks, listSystems, listTasks, listTime, listUsers,
} from "@/services/data";

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab = "overview" } = await searchParams;
  const { actor, t: d, lang } = await pageContext();
  const client = await getClient(actor, id);
  if (!client) notFound();
  const [users, members, domains, plans] = await Promise.all([listUsers(), clientMembers(id), clientDomains(id), listPlans(actor, id)]);
  const people = users.filter((u) => u.status === "active").map((u) => ({ id: u.id, name: u.name }));
  const uname = new Map(users.map((u) => [u.id, u.name]));
  const cl = [{ id: client.id, name: client.name }];
  const can = (p: Parameters<typeof actor.permissions.has>[0]) => actor.permissions.has(p);
  const finance = can("finance.read");
  const today = todayIL();
  const monthStart = today.slice(0, 8) + "01";
  const tasks = await listTasks(actor, { clientId: id });
  const monthTime = await listTime(actor, { clientId: id, from: monthStart });
  const monthHours = monthTime.reduce((s, e) => s + e.hours, 0);
  const open = tasks.filter((x) => x.status !== "done");
  const tabs = [
    { key: "overview", label: d.clients.overviewTab, href: `/clients/${id}` },
    { key: "tasks", label: d.clients.tasksTab, href: `/clients/${id}?tab=tasks`, count: open.length },
    { key: "posture", label: d.clients.postureTab, href: `/clients/${id}?tab=posture` },
    { key: "risks", label: d.clients.risksTab, href: `/clients/${id}?tab=risks` },
    { key: "assessments", label: d.clients.assessmentsTab, href: `/clients/${id}?tab=assessments` },
    { key: "time", label: d.clients.timeTab, href: `/clients/${id}?tab=time` },
  ];
  const ctx = { d, lang, clients: cl, users: people, showClient: false };

  return (
    <>
      <PageHeader
        eyebrow={<Link href={client.status === "prospect" ? "/prospects" : "/clients"} className="hover:text-primary">{client.status === "prospect" ? d.nav.prospects : d.nav.clients}</Link>}
        title={<span dir="auto">{client.name}</span>}
        description={<span className="flex flex-wrap items-center gap-2">{client.sector}{client.city && <> · {client.city}</>}<EnumBadge kind="clientStatus" value={client.status} labels={d.enums.clientStatus} /><EnumBadge kind="riskLevel" value={client.riskLevel} labels={d.enums.riskLevel} /></span>}
        actions={can("client.write") && (
          <Modal trigger={<><Pencil className="size-4" />{d.common.edit}</>} title={d.common.edit} variant="secondary" wide closeLabel={d.common.close}>
            <ClientForm d={d} users={people} client={client} />
          </Modal>
        )}
      />
      <Tabs items={tabs} active={tab} />
      <div className="mt-5">
        {tab === "overview" && (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Kpi label={d.overview.openTasks} value={fmtNum(open.length, lang)} />
                <Kpi label={d.common.overdue} value={fmtNum(open.filter((x) => x.dueDate && x.dueDate < today).length, lang)} tone="danger" />
                <Kpi label={d.clients.hoursThisMonth} value={<Ltr>{fmtNum(monthHours, lang, 1)}</Ltr>} hint={client.monthlyHours ? <>{d.fields.monthlyHours}: <Ltr>{client.monthlyHours}</Ltr></> : undefined} tone={client.monthlyHours && monthHours > client.monthlyHours ? "warning" : "neutral"} />
                <Kpi label={d.fields.employees} value={client.employeeCount ? fmtNum(client.employeeCount, lang) : "–"} />
              </div>
              <Card>
                <CardHeader title={d.clients.domainsTitle} />
                <ul className="divide-y divide-border">
                  {domains.map((dm) => (
                    <li key={dm.id} className="grid grid-cols-[minmax(0,1fr)_140px_140px] items-center gap-4 px-5 py-2.5 text-[13px]">
                      <span>
                        <span className="font-medium">{label(DOMAINS, dm.domainKey, lang)}</span>
                        <span className="block text-xs text-muted">{dm.ownerUserId ? uname.get(dm.ownerUserId) : d.common.unassigned} · {open.filter((x) => x.domainKey === dm.domainKey).length} {d.overview.openTasks}</span>
                      </span>
                      <span className="flex items-center gap-2"><Bar value={dm.maturity} max={5} tone={dm.maturity >= 4 ? "success" : dm.maturity >= 3 ? "primary" : "warning"} /><Ltr className="text-xs text-muted">{dm.maturity}/5</Ltr></span>
                      {(can("client.write") || can("posture.write")) ? (
                        <ActionForm action={setDomainAction} className="flex items-center gap-1.5">
                          <input type="hidden" name="clientId" value={id} />
                          <input type="hidden" name="domainKey" value={dm.domainKey} />
                          <input type="hidden" name="ownerUserId" value={dm.ownerUserId ?? ""} />
                          <Select name="maturity" defaultValue={String(dm.maturity)} aria-label={d.fields.maturity} className="h-8 w-16">
                            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                          </Select>
                          <Submit size="sm" variant="secondary">{d.common.save}</Submit>
                        </ActionForm>
                      ) : <span />}
                    </li>
                  ))}
                </ul>
                {(can("client.write") || can("posture.write")) && Object.keys(DOMAINS).some((k) => !domains.some((x) => x.domainKey === k)) && (
                  <ActionForm action={setDomainAction} className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-3">
                    <input type="hidden" name="clientId" value={id} />
                    <input type="hidden" name="maturity" value="1" />
                    <Select name="domainKey" className="h-8 w-60" aria-label={d.fields.domain}>
                      {Object.keys(DOMAINS).filter((k) => !domains.some((x) => x.domainKey === k)).map((k) => <option key={k} value={k}>{label(DOMAINS, k, lang)}</option>)}
                    </Select>
                    <Select name="ownerUserId" className="h-8 w-44" aria-label={d.fields.owner}>
                      <option value="">{d.common.unassigned}</option>
                      {people.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </Select>
                    <Submit size="sm" variant="subtle"><Plus className="size-3.5" />{d.common.add}</Submit>
                  </ActionForm>
                )}
              </Card>
              <Card>
                <CardHeader title={d.clients.plans} action={can("task.write") && (
                  <Modal trigger={<><Plus className="size-3.5" />{d.tasks.newPlan}</>} title={d.tasks.newPlan} variant="subtle" size="sm" closeLabel={d.common.close}><PlanForm d={d} clients={cl} clientId={id} /></Modal>
                )} />
                <ul className="divide-y divide-border">
                  {plans.map((p) => {
                    const pt = tasks.filter((x) => x.planId === p.id && !x.parentId);
                    const done = pt.filter((x) => x.status === "done").length;
                    return (
                      <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto_160px] items-center gap-4 px-5 py-3 text-[13px]">
                        <span dir="auto" className="font-medium">{p.title}</span>
                        <EnumBadge kind="planStatus" value={p.status} labels={d.enums.planStatus} />
                        <span className="flex items-center gap-2"><Bar value={done} max={pt.length || 1} tone="success" /><Ltr className="text-xs text-muted">{done}/{pt.length}</Ltr></span>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </div>
            <div className="flex flex-col gap-5">
              <Card>
                <CardHeader title={d.clients.contract} />
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-5 py-4 text-[13px]">
                  <dt className="text-muted">{d.fields.lead}</dt><dd><Person name={client.leadUserId ? uname.get(client.leadUserId) : null} /></dd>
                  {finance && <><dt className="text-muted">{d.fields.contractValue}</dt><dd><Ltr>{fmtMoney(client.contractValue, client.currency, lang)}</Ltr></dd></>}
                  <dt className="text-muted">{d.fields.monthlyHours}</dt><dd><Ltr>{client.monthlyHours ?? "–"}</Ltr></dd>
                  <dt className="text-muted">{d.fields.contractStart}</dt><dd className="tabular">{fmtDate(client.contractStart)}</dd>
                  <dt className="text-muted">{d.fields.contractEnd}</dt><dd className="tabular">{fmtDate(client.contractEnd)}</dd>
                  <dt className="text-muted">{d.fields.contact}</dt><dd dir="auto">{client.contactName ?? "–"}</dd>
                  <dt className="text-muted">{d.fields.contactEmail}</dt><dd><bdi>{client.contactEmail ?? "–"}</bdi></dd>
                  <dt className="text-muted">{d.fields.contactPhone}</dt><dd><bdi className="tabular">{client.contactPhone ?? "–"}</bdi></dd>
                </dl>
                {client.notes && <p className="border-t border-border px-5 py-3 text-[13px] text-muted" dir="auto">{client.notes}</p>}
              </Card>
              <Card>
                <CardHeader title={d.clients.teamTitle} />
                <ul className="divide-y divide-border">
                  {members.map((m) => {
                    const u = users.find((x) => x.id === m.userId);
                    if (!u) return null;
                    return (
                      <li key={m.userId} className="flex items-center justify-between gap-3 px-5 py-2.5 text-[13px]">
                        <span className="flex flex-col"><Person name={u.name} /><span className="ms-8 text-xs text-muted">{d.roles[u.role]}</span></span>
                        {can("client.write") && (
                          <ActionForm action={setMemberAction}>
                            <input type="hidden" name="clientId" value={id} /><input type="hidden" name="userId" value={u.id} /><input type="hidden" name="op" value="remove" />
                            <button className="grid size-7 place-items-center rounded text-faint hover:bg-danger-soft hover:text-danger" aria-label={d.clients.removeMember} title={d.clients.removeMember}><UserMinus className="size-3.5" /></button>
                          </ActionForm>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {can("client.write") && (
                  <ActionForm action={setMemberAction} className="flex gap-2 border-t border-border px-5 py-3">
                    <input type="hidden" name="clientId" value={id} />
                    <Select name="userId" className="h-8" aria-label={d.clients.addMember}>
                      {people.filter((p) => !members.some((m) => m.userId === p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </Select>
                    <Submit size="sm" variant="subtle"><Plus className="size-3.5" />{d.clients.addMember}</Submit>
                  </ActionForm>
                )}
              </Card>
            </div>
          </div>
        )}

        {tab === "tasks" && (
          <Card>
            <CardHeader title={d.clients.tasksTab} action={can("task.write") && (
              <Modal trigger={<><Plus className="size-3.5" />{d.tasks.new}</>} title={d.tasks.new} size="sm" wide closeLabel={d.common.close}>
                <TaskForm d={d} lang={lang} clients={cl} users={people} plans={plans} clientId={id} />
              </Modal>
            )} />
            <TasksTable {...ctx} tasks={tasks} />
          </Card>
        )}

        {tab === "posture" && (
          <Card>
            <CardHeader title={d.clients.postureTab} action={can("posture.write") && (
              <Modal trigger={<><Plus className="size-3.5" />{d.systems.new}</>} title={d.systems.new} size="sm" wide closeLabel={d.common.close}><SystemForm d={d} lang={lang} clients={cl} clientId={id} /></Modal>
            )} />
            <SystemsTable {...ctx} systems={await listSystems(actor, id)} canEdit={can("posture.write")} finance={finance} />
          </Card>
        )}

        {tab === "risks" && (
          <div className="flex flex-col gap-5">
            <Card>
              <CardHeader title={d.risks.register} action={can("posture.write") && (
                <Modal trigger={<><Plus className="size-3.5" />{d.risks.new}</>} title={d.risks.new} size="sm" wide closeLabel={d.common.close}><RiskForm d={d} lang={lang} clients={cl} users={people} clientId={id} /></Modal>
              )} />
              <RisksTable {...ctx} risks={await listRisks(actor, id)} canEdit={can("posture.write")} />
            </Card>
            <Card>
              <CardHeader title={d.risks.complianceTitle} action={can("posture.write") && (
                <Modal trigger={<><Plus className="size-3.5" />{d.risks.newCompliance}</>} title={d.risks.newCompliance} size="sm" closeLabel={d.common.close}><ComplianceForm d={d} lang={lang} clients={cl} clientId={id} /></Modal>
              )} />
              <ComplianceTable {...ctx} rows={await listCompliance(actor, id)} canEdit={can("posture.write")} />
            </Card>
          </div>
        )}

        {tab === "assessments" && (
          <Card>
            <CardHeader title={d.clients.assessmentsTab} action={can("posture.write") && (
              <Modal trigger={<><Plus className="size-3.5" />{d.assessments.new}</>} title={d.assessments.new} size="sm" wide closeLabel={d.common.close}><AssessmentForm d={d} clients={cl} users={people} clientId={id} finance={finance} /></Modal>
            )} />
            <AssessmentsTable {...ctx} rows={await listAssessments(actor, id)} canEdit={can("posture.write")} finance={finance} />
          </Card>
        )}

        {tab === "time" && (
          <Card>
            <CardHeader title={d.clients.timeTab} action={can("time.write_own") && (
              <Modal trigger={<><Plus className="size-3.5" />{d.time.report}</>} title={d.time.report} size="sm" closeLabel={d.common.close}><TimeForm d={d} clients={cl} clientId={id} tasks={open.map((x) => ({ id: x.id, title: x.title, clientId: x.clientId }))} compact /></Modal>
            )} />
            <TimeTable {...ctx} rows={await listTime(actor, { clientId: id })} showUser tasks={new Map(tasks.map((x) => [x.id, x.title]))} />
          </Card>
        )}
      </div>
    </>
  );
}
