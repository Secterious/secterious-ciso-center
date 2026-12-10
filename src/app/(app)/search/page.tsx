import Link from "next/link";
import { BriefcaseBusiness, ListChecks, Radar, ShieldCheck } from "lucide-react";
import { Card, EmptyState, PageHeader } from "@/components/ui/surface";
import { DOMAINS, label, SYSTEM_CATEGORIES } from "@/lib/catalog";
import { normalizeSearch } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { listClients, listRisks, listSystems, listTasks } from "@/services/data";

export const metadata = { title: "חיפוש" };

/** Global search across everything the actor can see. Hebrew-aware (niqqud and final letters folded). */
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const { actor, t: d, lang } = await pageContext();
  const terms = normalizeSearch(q.slice(0, 100)).split(/\s+/).filter(Boolean);
  const hit = (s: string) => terms.length > 0 && terms.every((tm) => normalizeSearch(s).includes(tm));
  const [clients, tasks, risks, systems] = await Promise.all([listClients(actor, ["active", "paused", "prospect", "former"]), listTasks(actor), listRisks(actor), listSystems(actor)]);
  const cname = new Map(clients.map((c) => [c.id, c.name]));
  const groups = [
    { icon: BriefcaseBusiness, title: d.fields.clients, items: clients.filter((c) => hit(`${c.name} ${c.sector} ${c.city ?? ""} ${c.contactName ?? ""}`)).map((c) => ({ id: c.id, label: c.name, sub: `${c.sector} · ${d.enums.clientStatus[c.status]}`, href: `/clients/${c.id}` })) },
    { icon: ListChecks, title: d.nav.tasks, items: tasks.filter((x) => hit(`${x.title} ${x.description ?? ""} ${cname.get(x.clientId)} ${label(DOMAINS, x.domainKey, lang)}`)).map((x) => ({ id: x.id, label: x.title, sub: `${cname.get(x.clientId)} · ${d.enums.taskStatus[x.status]}`, href: `/tasks/${x.id}` })) },
    { icon: Radar, title: d.risks.register, items: risks.filter((r) => hit(`${r.title} ${r.treatment ?? ""} ${cname.get(r.clientId)}`)).map((r) => ({ id: r.id, label: r.title, sub: cname.get(r.clientId) ?? "", href: `/clients/${r.clientId}?tab=risks` })) },
    { icon: ShieldCheck, title: d.nav.systems, items: systems.filter((s) => hit(`${s.category} ${label(SYSTEM_CATEGORIES, s.category, lang)} ${s.vendor ?? ""} ${s.product ?? ""} ${cname.get(s.clientId)}`)).map((s) => ({ id: s.id, label: `${label(SYSTEM_CATEGORIES, s.category, lang)} ${s.vendor ? `· ${s.vendor} ${s.product ?? ""}` : ""}`, sub: cname.get(s.clientId) ?? "", href: `/clients/${s.clientId}?tab=posture` })) },
  ].filter((g) => g.items.length);
  const total = groups.reduce((s, g) => s + g.items.length, 0);
  return (
    <>
      <PageHeader title={d.common.search} description={q ? <>&quot;<bdi>{q}</bdi>&quot; · {total} {d.common.results}</> : undefined} />
      {groups.length === 0 ? <Card><EmptyState title={d.common.noResults} /></Card> : (
        <div className="grid gap-5 lg:grid-cols-2">
          {groups.map((g) => (
            <Card key={g.title}>
              <h2 className="flex items-center gap-2 border-b border-border px-5 py-3 text-[14px] font-semibold"><g.icon className="size-4 text-muted" />{g.title} <span className="tabular text-xs font-normal text-muted">({g.items.length})</span></h2>
              <ul className="divide-y divide-border">
                {g.items.slice(0, 25).map((i) => (
                  <li key={i.id}><Link href={i.href} className="block px-5 py-2.5 hover:bg-surface-2"><span className="block text-[13.5px] font-medium" dir="auto">{i.label}</span><span className="block text-xs text-muted">{i.sub}</span></Link></li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
