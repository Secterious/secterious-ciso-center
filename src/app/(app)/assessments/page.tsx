import { Plus } from "lucide-react";
import { AssessmentForm } from "@/components/forms";
import { AssessmentsTable } from "@/components/tables";
import { Kpi } from "@/components/ui/bits";
import { Modal } from "@/components/ui/modal";
import { Card, PageHeader } from "@/components/ui/surface";
import { fmtNum } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { listAssessments, listClients, listUsers } from "@/services/data";

export const metadata = { title: "סקרי סיכונים ומבדקי חדירה" };

export default async function AssessmentsPage() {
  const { actor, t: d, lang } = await pageContext();
  const [clients, rows, users] = await Promise.all([listClients(actor, ["active", "paused", "prospect"]), listAssessments(actor), listUsers()]);
  const cl = clients.map((c) => ({ id: c.id, name: c.name }));
  const people = users.filter((u) => u.status === "active").map((u) => ({ id: u.id, name: u.name }));
  const canEdit = actor.permissions.has("posture.write");
  const finance = actor.permissions.has("finance.read");
  const sum = (k: "critical" | "high" | "medium" | "low") => rows.reduce((s, a) => s + a[k], 0);
  return (
    <>
      <PageHeader
        title={d.assessments.title}
        description={d.assessments.subtitle}
        actions={canEdit && <Modal trigger={<><Plus className="size-4" />{d.assessments.new}</>} title={d.assessments.new} wide closeLabel={d.common.close}><AssessmentForm d={d} clients={cl} users={people} finance={finance} /></Modal>}
      />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Kpi label={d.enums.assessmentStatus.in_progress} value={fmtNum(rows.filter((a) => a.status === "in_progress" || a.status === "reporting").length, lang)} tone="primary" />
        <Kpi label={d.fields.critical} value={fmtNum(sum("critical"), lang)} tone="danger" />
        <Kpi label={d.fields.high} value={fmtNum(sum("high"), lang)} tone="warning" />
        <Kpi label={d.fields.medium} value={fmtNum(sum("medium"), lang)} />
        <Kpi label={d.fields.low} value={fmtNum(sum("low"), lang)} />
      </div>
      <Card>
        <AssessmentsTable d={d} lang={lang} clients={cl} users={people} rows={rows} canEdit={canEdit} finance={finance} />
      </Card>
    </>
  );
}
