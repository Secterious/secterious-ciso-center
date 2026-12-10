import { FileSpreadsheet, FileText } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/surface";
import { pageContext } from "@/lib/page-context";
import type { ReportKind } from "@/services/reports";

export const metadata = { title: "דוחות" };

export default async function ReportsPage() {
  const { actor, t: d } = await pageContext();
  const items: { kind: ReportKind; title: string; desc: string; show: boolean }[] = [
    { kind: "clients", title: d.reports.clientsReport, desc: d.reports.clientsReportDesc, show: true },
    { kind: "tasks", title: d.reports.tasksReport, desc: d.reports.tasksReportDesc, show: true },
    { kind: "risks", title: d.reports.risksReport, desc: d.reports.risksReportDesc, show: true },
    { kind: "time", title: d.reports.timeReport, desc: d.reports.timeReportDesc, show: true },
    { kind: "assessments", title: d.reports.assessmentsReport, desc: d.reports.assessmentsReportDesc, show: true },
    { kind: "pipeline", title: d.reports.pipelineReport, desc: d.reports.pipelineReportDesc, show: actor.permissions.has("finance.read") },
  ];
  return (
    <>
      <PageHeader title={d.reports.title} description={d.reports.subtitle} />
      {!actor.permissions.has("report.export") ? <Card><EmptyState title={d.common.forbidden} /></Card> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.filter((i) => i.show).map((i) => (
            <Card key={i.kind} className="flex flex-col p-5">
              <h2 className="text-[15px] font-semibold">{i.title}</h2>
              <p className="mt-1 flex-1 text-[13px] leading-relaxed text-muted">{i.desc}</p>
              <div className="mt-4 flex gap-2">
                <a href={`/api/reports/${i.kind}/pdf`} className={buttonClass("secondary", "sm")} download><FileText className="size-4 text-danger" />{d.common.exportPdf}</a>
                <a href={`/api/reports/${i.kind}/xlsx`} className={buttonClass("secondary", "sm")} download><FileSpreadsheet className="size-4 text-success" />{d.common.exportExcel}</a>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
