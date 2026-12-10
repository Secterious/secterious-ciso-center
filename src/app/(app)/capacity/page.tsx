import { Info } from "lucide-react";
import { Bar, Kpi, Ltr, Person } from "@/components/ui/bits";
import { Badge, Card, CardHeader, PageHeader, Table, Td, Th } from "@/components/ui/surface";
import { DOMAINS, label } from "@/lib/catalog";
import { fmtDate, fmtNum, fmtPct } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { allMemberships, capacity, listTasks } from "@/services/data";

export const metadata = { title: "ניהול עומסים ומשאבים" };

export default async function CapacityPage() {
  const { actor, t: d, lang } = await pageContext();
  const [cap, tasks, members] = await Promise.all([capacity(actor), listTasks(actor, { openOnly: true }), allMemberships()]);
  const rows = [...cap.rows].sort((a, b) => b.utilization - a.utilization);
  const over = rows.filter((r) => r.utilization > 1);
  const free = rows.filter((r) => r.utilization < 0.7);
  const totalCap = rows.reduce((s, r) => s + r.user.weeklyCapacityHours, 0);
  const totalPlanned = rows.reduce((s, r) => s + r.planned, 0);
  const totalReported = rows.reduce((s, r) => s + r.reported, 0);
  const state = (u: number) => (u > 1 ? <Badge tone="danger" dot>{d.capacity.overloaded}</Badge> : u >= 0.7 ? <Badge tone="primary" dot>{d.capacity.balanced}</Badge> : <Badge tone="success" dot>{d.capacity.available}</Badge>);
  // Domains each person currently works in (from open tasks), to suggest same-domain rebalancing.
  const domainsOf = (uid: string) => [...new Set(tasks.filter((x) => x.assigneeId === uid).map((x) => x.domainKey))];
  return (
    <>
      <PageHeader title={d.capacity.title} description={<>{d.capacity.subtitle} · {d.time.weekOf} <bdi className="tabular">{fmtDate(cap.from)}</bdi></>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label={d.fields.capacity} value={<Ltr>{fmtNum(totalCap, lang)}</Ltr>} />
        <Kpi label={d.fields.assigned} value={<Ltr>{fmtNum(totalPlanned, lang, 1)}</Ltr>} hint={fmtPct(totalCap ? totalPlanned / totalCap : 0, lang)} />
        <Kpi label={d.capacity.weekReported} value={<Ltr>{fmtNum(totalReported, lang, 1)}</Ltr>} />
        <Kpi label={d.capacity.overloaded} value={fmtNum(over.length, lang)} tone={over.length ? "danger" : "success"} />
      </div>
      <Card className="mt-5">
        <Table>
          <thead>
            <tr>
              <Th>{d.time.employee}</Th>
              <Th>{d.fields.role}</Th>
              <Th>{d.fields.utilization}</Th>
              <Th>{d.fields.assigned}</Th>
              <Th>{d.fields.capacity}</Th>
              <Th>{d.capacity.weekReported}</Th>
              <Th>{d.capacity.openEstimate}</Th>
              <Th>{d.fields.clients}</Th>
              <Th>{d.fields.status}</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.user.id} className="hover:bg-surface-2">
                <Td><Person name={r.user.name} /></Td>
                <Td className="text-[13px] text-muted">{d.roles[r.user.role as keyof typeof d.roles]}</Td>
                <Td className="min-w-40"><span className="flex items-center gap-2"><Bar value={r.utilization} max={1} tone={r.utilization > 1 ? "danger" : r.utilization > 0.85 ? "warning" : "primary"} /><Ltr className="w-10 text-xs">{fmtPct(r.utilization, lang)}</Ltr></span></Td>
                <Td><Ltr>{fmtNum(r.planned, lang, 1)}</Ltr></Td>
                <Td><Ltr>{r.user.weeklyCapacityHours}</Ltr></Td>
                <Td><Ltr>{fmtNum(r.reported, lang, 1)}</Ltr></Td>
                <Td><Ltr>{fmtNum(r.openHours, lang)}</Ltr> <span className="text-xs text-muted">({r.openTasks})</span></Td>
                <Td><Ltr>{members.filter((m) => m.userId === r.user.id).length}</Ltr></Td>
                <Td>{state(r.utilization)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      {over.length > 0 && free.length > 0 && (
        <Card className="mt-5">
          <CardHeader title={d.capacity.rebalance} description={d.capacity.rebalanceBody} />
          <ul className="divide-y divide-border">
            {over.map((o) => {
              const doms = domainsOf(o.user.id);
              const match = free.filter((f) => domainsOf(f.user.id).some((x) => doms.includes(x)));
              const pick = (match.length ? match : free)[0];
              return (
                <li key={o.user.id} className="flex flex-wrap items-center gap-2 px-5 py-3 text-[13px]">
                  <Info className="size-4 text-primary" aria-hidden />
                  <strong>{o.user.name}</strong> <Ltr className="text-danger">({fmtPct(o.utilization, lang)})</Ltr>
                  <span className="text-muted">{lang === "he" ? "←" : "→"}</span>
                  <strong>{pick.user.name}</strong> <Ltr className="text-success">({fmtPct(pick.utilization, lang)})</Ltr>
                  <span className="text-xs text-muted">{doms.slice(0, 3).map((k) => label(DOMAINS, k, lang)).join(" · ")}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
