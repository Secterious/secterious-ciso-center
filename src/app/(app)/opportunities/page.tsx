import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { moveStageAction } from "@/app/actions/crud";
import { OpportunityForm } from "@/components/forms";
import { ActionForm } from "@/components/ui/action-form";
import { Kpi, Ltr, Person } from "@/components/ui/bits";
import { Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { Submit } from "@/components/ui/submit";
import { PageHeader } from "@/components/ui/surface";
import { label, SERVICES } from "@/lib/catalog";
import { fmtDate, fmtMoney, fmtNum, todayIL } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { listClients, listOpportunities, listUsers } from "@/services/data";

export const metadata = { title: "הזדמנויות עסקיות" };
const STAGES = ["lead", "qualified", "proposal", "negotiation", "won", "lost"] as const;

export default async function OpportunitiesPage() {
  const { actor, t: d, lang, currency } = await pageContext();
  if (!actor.permissions.has("finance.read")) notFound();
  const [opps, clients, users] = await Promise.all([listOpportunities(actor), listClients(actor, ["active", "paused", "prospect"]), listUsers()]);
  const cl = clients.map((c) => ({ id: c.id, name: c.name }));
  const people = users.filter((u) => u.status === "active").map((u) => ({ id: u.id, name: u.name }));
  const cname = new Map(clients.map((c) => [c.id, c.name]));
  const uname = new Map(users.map((u) => [u.id, u.name]));
  const canEdit = actor.permissions.has("opportunity.write");
  const inCur = opps.filter((o) => o.currency === currency);
  const open = inCur.filter((o) => o.stage !== "won" && o.stage !== "lost");
  const total = open.reduce((s, o) => s + o.value, 0);
  const weighted = open.reduce((s, o) => s + (o.value * o.probability) / 100, 0);
  const won = inCur.filter((o) => o.stage === "won").reduce((s, o) => s + o.value, 0);
  const today = todayIL();
  return (
    <>
      <PageHeader
        title={d.opportunities.title}
        description={d.opportunities.subtitle}
        actions={canEdit && <Modal trigger={<><Plus className="size-4" />{d.opportunities.new}</>} title={d.opportunities.new} wide closeLabel={d.common.close}><OpportunityForm d={d} lang={lang} clients={cl} users={people} /></Modal>}
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label={d.prospects.openOpps} value={fmtNum(open.length, lang)} />
        <Kpi label={`${d.common.total} ${d.fields.value}`} value={<Ltr>{fmtMoney(total, currency, lang)}</Ltr>} />
        <Kpi label={d.opportunities.weighted} value={<Ltr>{fmtMoney(weighted, currency, lang)}</Ltr>} tone="primary" />
        <Kpi label={d.enums.oppStage.won} value={<Ltr>{fmtMoney(won, currency, lang)}</Ltr>} tone="success" />
      </div>
      <h2 className="mt-6 mb-3 text-[15px] font-semibold">{d.opportunities.pipeline}</h2>
      <div className="grid gap-3 overflow-x-auto pb-2 [grid-template-columns:repeat(6,minmax(220px,1fr))]">
        {STAGES.map((st) => {
          const col = opps.filter((o) => o.stage === st);
          const sum = col.filter((o) => o.currency === currency).reduce((s, o) => s + o.value, 0);
          return (
            <section key={st} className="flex flex-col rounded-lg border border-border bg-surface-2">
              <header className="flex items-center justify-between border-b border-border px-3 py-2.5">
                <span className="text-[13px] font-semibold">{d.enums.oppStage[st]} <span className="tabular text-xs font-normal text-muted">({col.length})</span></span>
                <Ltr className="text-xs text-muted">{fmtMoney(sum, currency, lang)}</Ltr>
              </header>
              <ul className="flex flex-col gap-2 p-2">
                {col.map((o) => (
                  <li key={o.id} className="rounded-md border border-border bg-surface p-3 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[13px] leading-snug font-medium" dir="auto">{o.title}</span>
                      {canEdit && (
                        <Modal trigger={<Pencil className="size-3.5" />} title={d.common.edit} variant="ghost" size="sm" wide closeLabel={d.common.close}>
                          <OpportunityForm d={d} lang={lang} clients={cl} users={people} clientId={o.clientId} row={o} />
                        </Modal>
                      )}
                    </div>
                    <Link href={`/clients/${o.clientId}`} className="mt-1 block text-xs text-muted hover:text-primary">{cname.get(o.clientId)}</Link>
                    <div className="mt-1 text-xs text-muted">{label(SERVICES, o.service, lang)}</div>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <Ltr className="font-semibold">{fmtMoney(o.value, o.currency, lang)}</Ltr>
                      <Ltr className="text-muted">{o.probability}%</Ltr>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted">
                      <Person name={o.ownerUserId ? uname.get(o.ownerUserId) : null} />
                      <span className={`tabular ${o.expectedClose && o.expectedClose < today && !["won", "lost"].includes(o.stage) ? "text-danger" : ""}`}>{fmtDate(o.expectedClose)}</span>
                    </div>
                    {canEdit && (
                      <ActionForm action={moveStageAction} className="mt-2 flex gap-1.5 border-t border-border pt-2">
                        <input type="hidden" name="id" value={o.id} />
                        <Select name="stage" defaultValue={o.stage} className="h-7 text-xs" aria-label={d.opportunities.moveStage}>
                          {STAGES.map((s) => <option key={s} value={s}>{d.enums.oppStage[s]}</option>)}
                        </Select>
                        <Submit size="sm" variant="secondary" className="h-7">{d.common.save}</Submit>
                      </ActionForm>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
