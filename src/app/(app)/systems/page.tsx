import Link from "next/link";
import { Plus } from "lucide-react";
import { SystemForm } from "@/components/forms";
import { SystemsTable } from "@/components/tables";
import { Modal } from "@/components/ui/modal";
import { Card, CardHeader, PageHeader } from "@/components/ui/surface";
import { label, SYSTEM_CATEGORIES } from "@/lib/catalog";
import { pageContext } from "@/lib/page-context";
import { listClients, listSystems, listUsers } from "@/services/data";

export const metadata = { title: "מערכות הגנה" };

const CELL = { active: "bg-success text-white", partial: "bg-warning text-white", planned: "bg-primary-soft text-primary", missing: "bg-danger-soft text-danger" } as const;

export default async function SystemsPage() {
  const { actor, t: d, lang } = await pageContext();
  const [clients, systems, users] = await Promise.all([listClients(actor, ["active", "paused"]), listSystems(actor), listUsers()]);
  const cl = clients.map((c) => ({ id: c.id, name: c.name }));
  const cats = Object.keys(SYSTEM_CATEGORIES);
  const canEdit = actor.permissions.has("posture.write");
  return (
    <>
      <PageHeader
        title={d.systems.title}
        description={d.systems.subtitle}
        actions={canEdit && <Modal trigger={<><Plus className="size-4" />{d.systems.new}</>} title={d.systems.new} wide closeLabel={d.common.close}><SystemForm d={d} lang={lang} clients={cl} /></Modal>}
      />
      <Card>
        <CardHeader title={d.systems.coverageMatrix} description={d.systems.coverageDesc} />
        <div className="overflow-x-auto p-4">
          <table className="border-separate border-spacing-1 text-[12px]">
            <thead>
              <tr>
                <th className="sticky start-0 bg-surface px-2 text-start font-medium text-muted">{d.fields.client}</th>
                {cats.map((c) => <th key={c} className="px-1 text-center font-medium whitespace-nowrap text-muted"><bdi>{c}</bdi></th>)}
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c.id}>
                  <th scope="row" className="sticky start-0 bg-surface px-2 text-start font-medium whitespace-nowrap"><Link href={`/clients/${c.id}?tab=posture`} className="hover:text-primary">{c.name}</Link></th>
                  {cats.map((cat) => {
                    const s = systems.find((x) => x.clientId === c.id && x.category === cat);
                    const title = `${label(SYSTEM_CATEGORIES, cat, lang)}: ${s ? d.enums.systemStatus[s.status] : "–"}${s?.product ? ` (${s.vendor} ${s.product})` : ""}`;
                    return <td key={cat} title={title} aria-label={title} className={`h-8 min-w-12 rounded text-center ${s ? CELL[s.status] : "bg-bg-subtle text-faint"}`}>{s ? (s.coverage != null && s.coverage > 0 ? <bdi className="tabular">{s.coverage}%</bdi> : "•") : ""}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
            {(Object.keys(CELL) as (keyof typeof CELL)[]).map((k) => <span key={k} className="inline-flex items-center gap-1.5"><span className={`size-3 rounded-sm ${CELL[k]}`} />{d.enums.systemStatus[k]}</span>)}
          </div>
        </div>
      </Card>
      <Card className="mt-5">
        <SystemsTable d={d} lang={lang} clients={cl} users={users.map((u) => ({ id: u.id, name: u.name }))} systems={systems} canEdit={canEdit} finance={actor.permissions.has("finance.read")} />
      </Card>
    </>
  );
}
