import Link from "next/link";
import { AlertTriangle, BriefcaseBusiness, CheckCircle2, Circle, Clock, Gauge, ListChecks, Plus, TrendingUp } from "lucide-react";
import { ClientForm } from "@/components/forms";
import { BarList, ColumnChart, ProgressRow, StackBar } from "@/components/ui/charts";
import { Modal } from "@/components/ui/modal";
import { Bar, EnumBadge, Kpi, Person } from "@/components/ui/bits";
import { Card, CardHeader, PageHeader, Table, Td, Th } from "@/components/ui/surface";
import { DOMAINS, FRAMEWORKS, label } from "@/lib/catalog";
import { addDays, fmtDate, fmtMoney, fmtNum, fmtPct, todayIL, weekStart } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { capacity, listClients, listCompliance, listOpportunities, listRisks, listSystems, listTasks, listTime, listUsers, riskBand, riskScore, userMap } from "@/services/data";

const dayNum = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000;
/** Share of an inclusive date range that has passed by the end of `today`, plus days left. */
function span(start: string, end: string, today: string) {
  const len = dayNum(end) - dayNum(start) + 1;
  const done = Math.max(0, Math.min(len, dayNum(today) - dayNum(start) + 1));
  return { frac: len > 0 ? done / len : 0, left: Math.max(0, len - done) };
}
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

export const metadata = { title: "סקירה ניהולית" };

export default async function OverviewPage() {
  const { actor, t: d, lang, currency } = await pageContext();
  const today = todayIL();
  const y = +today.slice(0, 4), m = +today.slice(5, 7) - 1, q = Math.floor(m / 3);
  const monthStart = iso(y, m, 1), monthEnd = iso(y, m + 1, 0);
  const trendFrom = addDays(weekStart(today), -49);
  const [clients, allTasks, risks, compliance, systems, cap, users, time, staff] = await Promise.all([
    listClients(actor, ["active"]),
    listTasks(actor),
    listRisks(actor),
    listCompliance(actor),
    listSystems(actor),
    capacity(actor),
    userMap(),
    listTime(actor, { from: trendFrom < monthStart ? trendFrom : monthStart, to: today }),
    listUsers(),
  ]);
  const tasks = allTasks.filter((x) => x.status !== "done");
  const opps = actor.permissions.has("finance.read") ? await listOpportunities(actor) : [];
  const overdue = tasks.filter((x) => x.dueDate && x.dueDate < today);
  const openRisks = risks.filter((r) => r.status === "open" || r.status === "treating");
  const hot = openRisks.filter((r) => riskScore(r) >= 12);
  const capTotal = cap.rows.reduce((s, r) => s + r.user.weeklyCapacityHours, 0);
  const plannedTotal = cap.rows.reduce((s, r) => s + r.planned, 0);
  const pipeline = opps.filter((o) => !["won", "lost"].includes(o.stage) && o.currency === currency).reduce((s, o) => s + (o.value * o.probability) / 100, 0);
  const clientName = new Map(clients.map((c) => [c.id, c.name]));

  const upcoming = [
    ...tasks.filter((x) => x.dueDate && x.dueDate >= today && x.dueDate <= addDays(today, 30) && !x.parentId).map((x) => ({ date: x.dueDate!, title: x.title, kind: d.fields.task, client: x.clientId, href: `/tasks/${x.id}` })),
    ...compliance.filter((c) => c.nextAudit && c.nextAudit >= today && c.nextAudit <= addDays(today, 30)).map((c) => ({ date: c.nextAudit!, title: c.framework, kind: d.fields.nextAudit, client: c.clientId, href: `/clients/${c.clientId}?tab=risks` })),
    ...systems.filter((s) => s.renewalDate && s.renewalDate >= today && s.renewalDate <= addDays(today, 30)).map((s) => ({ date: s.renewalDate!, title: `${s.category} · ${s.product ?? ""}`, kind: d.fields.renewal, client: s.clientId, href: `/clients/${s.clientId}?tab=posture` })),
  ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 9);

  const matrix: number[][] = Array.from({ length: 5 }, () => Array(5).fill(0));
  for (const r of openRisks) matrix[5 - r.impact][r.likelihood - 1]++;

  const byDomain = Object.keys(DOMAINS).map((k) => ({ k, n: tasks.filter((x) => x.domainKey === k && !x.parentId).length })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  const maxDomain = Math.max(1, ...byDomain.map((x) => x.n));

  const o = d.overview;
  const days = (n: number) => `${fmtNum(n, lang)} ${o.daysLeft}`;
  const ws = weekStart(today);
  const periods = [
    { key: "week", label: o.week, ...span(ws, addDays(ws, 4), today), range: `${fmtDate(ws)} - ${fmtDate(addDays(ws, 4))}` },
    { key: "month", label: o.month, ...span(monthStart, monthEnd, today), range: `${fmtDate(monthStart)} - ${fmtDate(monthEnd)}` },
    { key: "quarter", label: `${o.quarter} ${q + 1}`, ...span(iso(y, q * 3, 1), iso(y, q * 3 + 3, 0), today), range: `${fmtDate(iso(y, q * 3, 1))} - ${fmtDate(iso(y, q * 3 + 3, 0))}` },
    { key: "year", label: `${o.year} ${y}`, ...span(iso(y, 0, 1), iso(y, 11, 31), today), range: `${fmtDate(iso(y, 0, 1))} - ${fmtDate(iso(y, 11, 31))}` },
  ];

  const monthTime = time.filter((e) => e.workDate >= monthStart);
  const loggedMonth = monthTime.reduce((s, e) => s + e.hours, 0);
  const contracted = clients.reduce((s, c) => s + (c.monthlyHours ?? 0), 0);
  const monthFrac = periods[1].frac;
  const r1 = (n: number) => Math.round(n * 10) / 10;

  const weeks = Array.from({ length: 8 }, (_, i) => addDays(trendFrom, i * 7));
  const trend = weeks.map((w) => {
    const es = time.filter((e) => e.workDate >= w && e.workDate <= addDays(w, 6));
    return { key: w, label: fmtDate(w).slice(0, 5), a: r1(es.filter((e) => e.billable).reduce((s, e) => s + e.hours, 0)), b: r1(es.filter((e) => !e.billable).reduce((s, e) => s + e.hours, 0)), current: w === ws };
  });

  const topTasks = allTasks.filter((x) => !x.parentId);
  const statusTone = { todo: "faint", in_progress: "primary", review: "warning", blocked: "danger", done: "success" } as const;
  const statusParts = (Object.keys(statusTone) as (keyof typeof statusTone)[]).map((k) => ({ key: k, label: d.enums.taskStatus[k], value: topTasks.filter((x) => x.status === k).length, tone: statusTone[k] }));
  const doneShare = topTasks.length ? topTasks.filter((x) => x.status === "done").length / topTasks.length : 0;

  const levelTone = { critical: "danger", high: "danger", medium: "warning", low: "success" } as const;
  const riskLevels = (["critical", "high", "medium", "low"] as const).map((k) => ({ key: k, label: d.enums.riskLevel[k], value: openRisks.filter((r) => riskBand(riskScore(r)) === k).length, tone: levelTone[k] }));

  const fwKeys = [...new Set(compliance.map((c) => c.framework))];
  const byFramework = fwKeys.map((k) => {
    const rows = compliance.filter((c) => c.framework === k);
    const avg = rows.reduce((s, c) => s + c.score, 0) / rows.length;
    return { key: k, label: label(FRAMEWORKS, k, lang), value: avg, display: `${Math.round(avg)}%`, tone: (avg >= 85 ? "success" : avg >= 60 ? "warning" : "danger") as "success" | "warning" | "danger" };
  }).sort((a, b) => b.value - a.value);

  const contracts = clients.map((c) => ({
    c,
    time: c.contractStart && c.contractEnd ? span(c.contractStart, c.contractEnd, today) : null,
    hours: monthTime.filter((e) => e.clientId === c.id).reduce((s, e) => s + e.hours, 0),
  }));

  const canAddClient = actor.permissions.has("client.write");
  const people = staff.filter((u) => u.status === "active").map((u) => ({ id: u.id, name: u.name }));
  const newClient = canAddClient && (
    <Modal trigger={<><Plus className="size-4" />{d.clients.new}</>} title={d.clients.newTitle} wide closeLabel={d.common.close}>
      <ClientForm d={d} users={people} />
    </Modal>
  );
  const onboarding = clients.length === 0 && canAddClient;
  const steps = [
    { label: o.stepClient, done: clients.length > 0 },
    { label: o.stepTeam, done: staff.length > 1, href: actor.permissions.has("user.manage") ? "/users" : undefined },
    { label: o.stepWork, done: allTasks.length > 0, href: "/tasks" },
  ];

  return (
    <>
      <PageHeader eyebrow={o.eyebrow} title={`${o.greeting}, ${actor.name.split(" ")[0]}`} description={o.subtitle} actions={newClient} />
      {onboarding && (
        <Card className="mb-5 border-primary/30 bg-primary-soft/40">
          <div className="flex flex-wrap items-center gap-6 px-5 py-5">
            <div className="min-w-60 flex-1">
              <h2 className="text-[16px] font-semibold">{o.emptyTitle}</h2>
              <p className="mt-1 max-w-xl text-[13px] text-muted">{o.emptyDesc}</p>
            </div>
            <ol className="flex flex-col gap-2 text-[13px]">
              {steps.map((st) => (
                <li key={st.label} className="flex items-center gap-2">
                  {st.done ? <CheckCircle2 className="size-4 text-success" /> : <Circle className="size-4 text-faint" />}
                  {st.href && !st.done ? <Link href={st.href} className="hover:text-primary hover:underline">{st.label}</Link> : <span className={st.done ? "text-muted line-through" : ""}>{st.label}</span>}
                </li>
              ))}
            </ol>
          </div>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label={d.overview.kpiClients} value={fmtNum(clients.length, lang)} icon={<BriefcaseBusiness className="size-4" />} />
        <Kpi label={d.overview.kpiOpenTasks} value={fmtNum(tasks.length, lang)} icon={<ListChecks className="size-4" />} />
        <Kpi label={d.overview.kpiOverdue} value={fmtNum(overdue.length, lang)} tone={overdue.length ? "danger" : "success"} icon={<Clock className="size-4" />} />
        <Kpi label={d.overview.kpiCriticalRisks} value={fmtNum(hot.length, lang)} tone={hot.length ? "warning" : "success"} icon={<AlertTriangle className="size-4" />} />
        <Kpi label={d.overview.kpiUtilization} value={fmtPct(capTotal ? plannedTotal / capTotal : 0, lang)} icon={<Gauge className="size-4" />} />
        {actor.permissions.has("finance.read") && <Kpi label={d.overview.kpiPipeline} value={<bdi>{fmtMoney(pipeline, currency, lang)}</bdi>} tone="primary" icon={<TrendingUp className="size-4" />} />}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader title={o.timeProgress} description={o.timeProgressDesc} />
          <div className="flex flex-col gap-4 px-5 py-4">
            {periods.map((p) => (
              <ProgressRow key={p.key} label={p.label} value={p.frac} tone={p.frac > 0.85 ? "warning" : "primary"} right={fmtPct(p.frac, lang)} hint={<><span className="tabular">{p.range}</span> · {days(p.left)}</>} />
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title={o.hoursMonth} description={o.hoursMonthDesc} />
          <div className="px-5 py-4">
            <div className="flex items-baseline gap-2">
              <span className="tabular text-[28px] leading-8 font-semibold">{fmtNum(r1(loggedMonth), lang, 1)}</span>
              <span className="text-sm text-muted">/ <span className="tabular">{fmtNum(contracted, lang)}</span> {o.contracted}</span>
            </div>
            <div className="mt-4">
              <ProgressRow label={o.logged} value={loggedMonth} max={Math.max(contracted, loggedMonth, 1)} marker={contracted * monthFrac} tone={contracted && loggedMonth > contracted ? "danger" : contracted && loggedMonth < contracted * monthFrac * 0.8 ? "warning" : "success"} right={contracted ? fmtPct(loggedMonth / contracted, lang) : "–"} hint={<>{o.expectedByNow}: <span className="tabular">{fmtNum(r1(contracted * monthFrac), lang, 1)}</span></>} />
            </div>
            <div className="mt-5 border-t border-border pt-4">
              <ProgressRow label={o.completionRate} value={doneShare} tone="success" right={`${fmtNum(topTasks.filter((x) => x.status === "done").length, lang)} / ${fmtNum(topTasks.length, lang)}`} />
            </div>
          </div>
        </Card>
        <Card className="lg:col-span-2 xl:col-span-1">
          <CardHeader title={o.hoursTrend} description={o.hoursTrendDesc} />
          <div className="px-5 py-4">
            <ColumnChart columns={trend} aLabel={o.billable} bLabel={o.nonBillable} unit={d.fields.hours ?? ""} emptyLabel={d.common.noData} />
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader title={o.tasksByStatus} description={o.tasksByStatusDesc} />
          <div className="px-5 py-4"><StackBar parts={statusParts} emptyLabel={d.common.noData} /></div>
        </Card>
        <Card>
          <CardHeader title={o.risksByLevel} />
          <div className="px-5 py-4"><BarList items={riskLevels.filter((r) => r.value || openRisks.length)} emptyLabel={d.common.noData} /></div>
        </Card>
        <Card>
          <CardHeader title={o.complianceByFramework} />
          <div className="px-5 py-4"><BarList items={byFramework} max={100} emptyLabel={d.common.noData} /></div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title={d.overview.clientHealth} description={d.overview.clientHealthDesc} />
          <Table>
            <thead>
              <tr>
                <Th>{d.fields.client}</Th>
                <Th>{d.fields.riskLevel}</Th>
                <Th>{d.overview.openTasks}</Th>
                <Th>{d.common.overdue}</Th>
                <Th>{d.overview.compliance}</Th>
                <Th>{d.fields.lead}</Th>
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => {
                const ct = tasks.filter((x) => x.clientId === c.id);
                const co = compliance.filter((x) => x.clientId === c.id);
                const avg = co.length ? co.reduce((s, x) => s + x.score, 0) / co.length / 100 : 0;
                return (
                  <tr key={c.id} className="hover:bg-surface-2">
                    <Td><Link href={`/clients/${c.id}`} className="font-medium hover:text-primary">{c.name}</Link><div className="text-xs text-muted">{c.sector}</div></Td>
                    <Td><EnumBadge kind="riskLevel" value={c.riskLevel} labels={d.enums.riskLevel} /></Td>
                    <Td className="tabular">{fmtNum(ct.length, lang)}</Td>
                    <Td className={`tabular ${ct.some((x) => x.dueDate && x.dueDate < today) ? "font-semibold text-danger" : "text-muted"}`}>{fmtNum(ct.filter((x) => x.dueDate && x.dueDate < today).length, lang)}</Td>
                    <Td className="min-w-32">
                      <div className="flex items-center gap-2"><Bar value={avg} tone={avg >= 0.85 ? "success" : avg >= 0.6 ? "warning" : "danger"} /><span className="tabular w-10 text-xs text-muted">{fmtPct(avg, lang)}</span></div>
                    </Td>
                    <Td><Person name={c.leadUserId ? users.get(c.leadUserId)?.name : null} /></Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>

        <Card>
          <CardHeader title={d.overview.riskMatrix} description={d.overview.riskMatrixDesc} />
          <div className="p-5">
            <div className="flex gap-2">
              <div className="flex w-5 items-center justify-center text-[11px] text-muted [writing-mode:vertical-rl] rtl:rotate-0 ltr:rotate-180">{d.fields.impact}</div>
              <div className="flex-1">
                <div className="grid grid-cols-5 gap-1" role="table" aria-label={d.overview.riskMatrix}>
                  {matrix.map((row, ri) =>
                    row.map((n, ci) => {
                      const band = riskBand((5 - ri) * (ci + 1));
                      const bg = { low: "bg-success-soft text-success", medium: "bg-warning-soft text-warning", high: "bg-danger-soft text-danger", critical: "bg-danger text-white" }[band];
                      return <div key={`${ri}-${ci}`} role="cell" className={`tabular grid h-11 place-items-center rounded text-sm font-semibold ${bg} ${n ? "" : "opacity-50"}`}>{n || ""}</div>;
                    }),
                  )}
                </div>
                <div className="mt-1.5 text-center text-[11px] text-muted">{d.fields.likelihood}</div>
              </div>
            </div>
          </div>
          <div className="border-t border-border px-5 py-4">
            <h3 className="mb-3 text-[13px] font-semibold">{d.overview.tasksByDomain}</h3>
            <ul className="flex flex-col gap-2">
              {byDomain.slice(0, 6).map((x) => (
                <li key={x.k} className="grid grid-cols-[minmax(0,1fr)_120px_28px] items-center gap-3 text-[13px]">
                  <span className="truncate">{label(DOMAINS, x.k, lang)}</span>
                  <Bar value={x.n} max={maxDomain} />
                  <span className="tabular text-xs text-muted">{x.n}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader title={o.contractProgress} description={o.contractProgressDesc} />
          <ul className="flex flex-col gap-4 px-5 py-4">
            {contracts.length === 0 && <li className="py-4 text-center text-sm text-muted">{d.common.noData}</li>}
            {contracts.map(({ c, time: ct, hours }) => (
              <li key={c.id}>
                <Link href={`/clients/${c.id}`} className="mb-1.5 block truncate text-[13px] font-medium hover:text-primary" dir="auto">{c.name}</Link>
                <div className="grid grid-cols-[72px_minmax(0,1fr)_64px] items-center gap-2 text-xs text-muted">
                  <span>{o.contractTime}</span>
                  {ct ? <><div className="h-1.5 overflow-hidden rounded-full bg-bg-subtle"><div className={`h-full rounded-full ${ct.frac > 0.9 ? "bg-warning" : "bg-primary"}`} style={{ width: `${ct.frac * 100}%` }} /></div><span className="tabular text-end">{fmtPct(ct.frac, lang)}</span></> : <span className="col-span-2">{o.noContractDates}</span>}
                  <span>{o.monthHours}</span>
                  {c.monthlyHours ? <><div className="h-1.5 overflow-hidden rounded-full bg-bg-subtle"><div className={`h-full rounded-full ${hours > c.monthlyHours ? "bg-danger" : "bg-success"}`} style={{ width: `${Math.min(100, (hours / c.monthlyHours) * 100)}%` }} /></div><span className="tabular text-end">{fmtNum(r1(hours), lang, 1)}/{fmtNum(c.monthlyHours, lang)}</span></> : <span className="col-span-2 tabular">{fmtNum(r1(hours), lang, 1)}</span>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title={d.overview.upcoming} description={d.overview.upcomingDesc} />
          <ul className="divide-y divide-border">
            {upcoming.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">{d.common.noData}</li>}
            {upcoming.map((u, i) => (
              <li key={i}>
                <Link href={u.href} className="flex items-center gap-4 px-5 py-2.5 hover:bg-surface-2">
                  <span className="tabular w-[86px] shrink-0 text-[13px] font-medium text-fg">{fmtDate(u.date)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px]" dir="auto">{u.title}</span>
                    <span className="block text-xs text-muted">{u.kind} · {clientName.get(u.client)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title={d.overview.teamLoad} description={d.overview.teamLoadDesc} action={<Link href="/capacity" className="text-xs text-primary hover:underline">{d.nav.capacity}</Link>} />
          <ul className="flex flex-col gap-3 px-5 py-4">
            {cap.rows.map((r) => (
              <li key={r.user.id} className="grid grid-cols-[150px_minmax(0,1fr)_48px] items-center gap-3 text-[13px]">
                <span className="truncate">{r.user.name}</span>
                <Bar value={r.utilization} max={1} tone={r.utilization > 1 ? "danger" : r.utilization > 0.85 ? "warning" : "primary"} />
                <span className={`tabular text-xs ${r.utilization > 1 ? "font-semibold text-danger" : "text-muted"}`}>{fmtPct(r.utilization, lang)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
