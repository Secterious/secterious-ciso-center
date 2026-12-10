import Link from "next/link";
import { AlertTriangle, BriefcaseBusiness, Clock, Gauge, ListChecks, TrendingUp } from "lucide-react";
import { Bar, EnumBadge, Kpi, Person } from "@/components/ui/bits";
import { Card, CardHeader, PageHeader, Table, Td, Th } from "@/components/ui/surface";
import { DOMAINS, label } from "@/lib/catalog";
import { addDays, fmtDate, fmtMoney, fmtNum, fmtPct, todayIL } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { capacity, listClients, listCompliance, listOpportunities, listRisks, listSystems, listTasks, riskBand, riskScore, userMap } from "@/services/data";

export const metadata = { title: "סקירה ניהולית" };

export default async function OverviewPage() {
  const { actor, t: d, lang, currency } = await pageContext();
  const today = todayIL();
  const [clients, tasks, risks, compliance, systems, cap, users] = await Promise.all([
    listClients(actor, ["active"]),
    listTasks(actor, { openOnly: true }),
    listRisks(actor),
    listCompliance(actor),
    listSystems(actor),
    capacity(actor),
    userMap(),
  ]);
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

  return (
    <>
      <PageHeader eyebrow={d.overview.eyebrow} title={`${d.overview.greeting}, ${actor.name.split(" ")[0]}`} description={d.overview.subtitle} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label={d.overview.kpiClients} value={fmtNum(clients.length, lang)} icon={<BriefcaseBusiness className="size-4" />} />
        <Kpi label={d.overview.kpiOpenTasks} value={fmtNum(tasks.length, lang)} icon={<ListChecks className="size-4" />} />
        <Kpi label={d.overview.kpiOverdue} value={fmtNum(overdue.length, lang)} tone={overdue.length ? "danger" : "success"} icon={<Clock className="size-4" />} />
        <Kpi label={d.overview.kpiCriticalRisks} value={fmtNum(hot.length, lang)} tone={hot.length ? "warning" : "success"} icon={<AlertTriangle className="size-4" />} />
        <Kpi label={d.overview.kpiUtilization} value={fmtPct(capTotal ? plannedTotal / capTotal : 0, lang)} icon={<Gauge className="size-4" />} />
        {actor.permissions.has("finance.read") && <Kpi label={d.overview.kpiPipeline} value={<bdi>{fmtMoney(pipeline, currency, lang)}</bdi>} tone="primary" icon={<TrendingUp className="size-4" />} />}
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

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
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
