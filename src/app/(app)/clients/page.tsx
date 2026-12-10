import { Plus } from "lucide-react";
import { ClientForm } from "@/components/forms";
import { EnumBadge, Ltr, Person } from "@/components/ui/bits";
import { DataTable } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/modal";
import { Card, PageHeader } from "@/components/ui/surface";
import { fmtDate, fmtMoney, fmtNum, todayIL } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { enumOptions, tableLabels } from "@/lib/view";
import { listClients, listCompliance, listTasks, listUsers } from "@/services/data";

export const metadata = { title: "לקוחות פעילים" };

export default async function ClientsPage() {
  const { actor, t: d, lang } = await pageContext();
  const [clients, tasks, compliance, users] = await Promise.all([listClients(actor, ["active", "paused"]), listTasks(actor, { openOnly: true }), listCompliance(actor), listUsers()]);
  const uname = new Map(users.map((u) => [u.id, u.name]));
  const finance = actor.permissions.has("finance.read");
  const today = todayIL();
  const columns = [
    { key: "name", label: d.fields.client },
    { key: "sector", label: d.fields.sector },
    { key: "status", label: d.fields.status },
    { key: "risk", label: d.fields.riskLevel },
    { key: "tasks", label: d.overview.openTasks },
    { key: "compliance", label: d.overview.avgCompliance },
    { key: "lead", label: d.fields.lead },
    ...(finance ? [{ key: "value", label: d.fields.contractValue }] : []),
    { key: "end", label: d.fields.contractEnd },
  ];
  const riskRank = { low: 1, medium: 2, high: 3, critical: 4 };
  const rows = clients.map((c) => {
    const ct = tasks.filter((x) => x.clientId === c.id);
    const co = compliance.filter((x) => x.clientId === c.id);
    const avg = co.length ? Math.round(co.reduce((s, x) => s + x.score, 0) / co.length) : null;
    const lead = c.leadUserId ? uname.get(c.leadUserId) : null;
    return {
      id: c.id,
      href: `/clients/${c.id}`,
      text: [c.name, c.sector, c.city, lead, c.contactName].filter(Boolean).join(" "),
      facets: { status: c.status, risk: c.riskLevel, lead: c.leadUserId ?? "" },
      sort: { name: c.name, sector: c.sector, status: c.status, risk: riskRank[c.riskLevel], tasks: ct.length, compliance: avg, lead: lead ?? null, value: c.contractValue, end: c.contractEnd },
      cells: {
        name: <span dir="auto">{c.name}</span>,
        sector: <span className="text-muted">{c.sector}</span>,
        status: <EnumBadge kind="clientStatus" value={c.status} labels={d.enums.clientStatus} />,
        risk: <EnumBadge kind="riskLevel" value={c.riskLevel} labels={d.enums.riskLevel} />,
        tasks: <span className="tabular">{fmtNum(ct.length, lang)}{ct.some((x) => x.dueDate && x.dueDate < today) && <span className="ms-1.5 text-xs text-danger">({fmtNum(ct.filter((x) => x.dueDate && x.dueDate < today).length, lang)} {d.common.overdue})</span>}</span>,
        compliance: avg == null ? "–" : <Ltr>{avg}%</Ltr>,
        lead: <Person name={lead} />,
        value: <Ltr>{fmtMoney(c.contractValue, c.currency, lang)}</Ltr>,
        end: <span className="tabular">{fmtDate(c.contractEnd)}</span>,
      },
    };
  });
  const people = users.filter((u) => u.status === "active").map((u) => ({ id: u.id, name: u.name }));
  return (
    <>
      <PageHeader
        title={d.clients.title}
        description={d.clients.subtitle}
        actions={actor.permissions.has("client.write") && (
          <Modal trigger={<><Plus className="size-4" />{d.clients.new}</>} title={d.clients.newTitle} wide closeLabel={d.common.close}>
            <ClientForm d={d} users={people} />
          </Modal>
        )}
      />
      <Card>
        <DataTable
          lang={lang}
          labels={tableLabels(d)}
          columns={columns}
          rows={rows}
          initialSort={{ key: "risk", dir: "desc" }}
          filters={[
            { key: "status", label: d.fields.status, options: enumOptions({ active: d.enums.clientStatus.active, paused: d.enums.clientStatus.paused }) },
            { key: "risk", label: d.fields.riskLevel, options: enumOptions(d.enums.riskLevel) },
            { key: "lead", label: d.fields.lead, options: people.filter((p) => clients.some((c) => c.leadUserId === p.id)).map((p) => ({ value: p.id, label: p.name })) },
          ]}
        />
      </Card>
    </>
  );
}
