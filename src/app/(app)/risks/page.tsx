import { Plus } from "lucide-react";
import { ComplianceForm, RiskForm } from "@/components/forms";
import { ComplianceTable, RisksTable } from "@/components/tables";
import { Kpi } from "@/components/ui/bits";
import { Modal } from "@/components/ui/modal";
import { Card, CardHeader, PageHeader } from "@/components/ui/surface";
import { fmtNum, fmtPct } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { listClients, listCompliance, listRisks, listUsers, riskBand, riskScore } from "@/services/data";

export const metadata = { title: "ניהול סיכונים ורגולציה" };

export default async function RisksPage() {
  const { actor, t: d, lang } = await pageContext();
  const [clients, risks, compliance, users] = await Promise.all([listClients(actor, ["active", "paused"]), listRisks(actor), listCompliance(actor), listUsers()]);
  const cl = clients.map((c) => ({ id: c.id, name: c.name }));
  const people = users.filter((u) => u.status === "active").map((u) => ({ id: u.id, name: u.name }));
  const canEdit = actor.permissions.has("posture.write");
  const open = risks.filter((r) => r.status === "open" || r.status === "treating");
  const bands = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const r of open) bands[riskBand(riskScore(r))]++;
  const avg = compliance.length ? compliance.reduce((s, c) => s + c.score, 0) / compliance.length / 100 : 0;
  const matrix: number[][] = Array.from({ length: 5 }, () => Array(5).fill(0));
  for (const r of open) matrix[5 - r.impact][r.likelihood - 1]++;
  return (
    <>
      <PageHeader
        title={d.risks.title}
        description={d.risks.subtitle}
        actions={canEdit && (
          <>
            <Modal trigger={<><Plus className="size-4" />{d.risks.newCompliance}</>} title={d.risks.newCompliance} variant="secondary" closeLabel={d.common.close}><ComplianceForm d={d} lang={lang} clients={cl} /></Modal>
            <Modal trigger={<><Plus className="size-4" />{d.risks.new}</>} title={d.risks.new} wide closeLabel={d.common.close}><RiskForm d={d} lang={lang} clients={cl} users={people} /></Modal>
          </>
        )}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Kpi label={d.enums.riskLevel.critical} value={fmtNum(bands.critical, lang)} tone="danger" />
          <Kpi label={d.enums.riskLevel.high} value={fmtNum(bands.high, lang)} tone="danger" />
          <Kpi label={d.enums.riskLevel.medium} value={fmtNum(bands.medium, lang)} tone="warning" />
          <Kpi label={d.enums.riskLevel.low} value={fmtNum(bands.low, lang)} tone="success" />
          <Kpi label={d.overview.avgCompliance} value={fmtPct(avg, lang)} tone="primary" />
        </div>
        <Card className="row-span-2">
          <CardHeader title={d.risks.heatmap} description={d.overview.riskMatrixDesc} />
          <div className="flex gap-2 p-4">
            <div className="flex w-5 items-center justify-center text-[11px] text-muted [writing-mode:vertical-rl] ltr:rotate-180">{d.fields.impact}</div>
            <div className="flex-1">
              <div className="grid grid-cols-5 gap-1">
                {matrix.map((row, ri) => row.map((n, ci) => {
                  const band = riskBand((5 - ri) * (ci + 1));
                  const bg = { low: "bg-success-soft text-success", medium: "bg-warning-soft text-warning", high: "bg-danger-soft text-danger", critical: "bg-danger text-white" }[band];
                  return <div key={`${ri}${ci}`} className={`tabular grid h-10 place-items-center rounded text-sm font-semibold ${bg} ${n ? "" : "opacity-50"}`}>{n || ""}</div>;
                }))}
              </div>
              <div className="mt-1.5 text-center text-[11px] text-muted">{d.fields.likelihood}</div>
            </div>
          </div>
        </Card>
      </div>
      <Card className="mt-5">
        <CardHeader title={d.risks.register} />
        <RisksTable d={d} lang={lang} clients={cl} users={people} risks={risks} canEdit={canEdit} />
      </Card>
      <Card className="mt-5">
        <CardHeader title={d.risks.complianceTitle} />
        <ComplianceTable d={d} lang={lang} clients={cl} users={people} rows={compliance} canEdit={canEdit} />
      </Card>
    </>
  );
}
