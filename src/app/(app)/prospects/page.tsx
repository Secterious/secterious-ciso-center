import { Plus } from "lucide-react";
import { ClientForm } from "@/components/forms";
import { EnumBadge, Ltr, Person } from "@/components/ui/bits";
import { DataTable } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/modal";
import { Card, PageHeader } from "@/components/ui/surface";
import { fmtMoney, fmtNum } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { enumOptions, tableLabels } from "@/lib/view";
import { listClients, listOpportunities, listUsers } from "@/services/data";

export const metadata = { title: "לקוחות פוטנציאליים" };

export default async function ProspectsPage() {
  const { actor, t: d, lang, currency } = await pageContext();
  const [prospects, users] = await Promise.all([listClients(actor, ["prospect"]), listUsers()]);
  const finance = actor.permissions.has("finance.read");
  const opps = finance ? await listOpportunities(actor) : [];
  const uname = new Map(users.map((u) => [u.id, u.name]));
  const people = users.filter((u) => u.status === "active").map((u) => ({ id: u.id, name: u.name }));
  return (
    <>
      <PageHeader
        title={d.prospects.title}
        description={d.prospects.subtitle}
        actions={actor.permissions.has("client.write") && (
          <Modal trigger={<><Plus className="size-4" />{d.prospects.new}</>} title={d.prospects.new} wide closeLabel={d.common.close}>
            <ClientForm d={d} users={people} status="prospect" />
          </Modal>
        )}
      />
      <Card>
        <DataTable
          lang={lang}
          labels={tableLabels(d)}
          columns={[
            { key: "name", label: d.fields.name },
            { key: "sector", label: d.fields.sector },
            { key: "city", label: d.fields.city },
            { key: "employees", label: d.fields.employees },
            { key: "risk", label: d.fields.riskLevel },
            { key: "contact", label: d.fields.contact },
            { key: "lead", label: d.fields.lead },
            ...(finance ? [{ key: "opps", label: d.prospects.openOpps }] : []),
          ]}
          rows={prospects.map((p) => {
            const po = opps.filter((o) => o.clientId === p.id && !["won", "lost"].includes(o.stage));
            const sum = po.filter((o) => o.currency === currency).reduce((s, o) => s + o.value, 0);
            return {
              id: p.id,
              href: `/clients/${p.id}`,
              text: [p.name, p.sector, p.city, p.contactName].join(" "),
              facets: { risk: p.riskLevel },
              sort: { name: p.name, sector: p.sector, city: p.city, employees: p.employeeCount, risk: p.riskLevel, contact: p.contactName, lead: p.leadUserId ? uname.get(p.leadUserId) ?? null : null, opps: sum },
              cells: {
                name: <span dir="auto">{p.name}</span>,
                sector: p.sector,
                city: p.city ?? "–",
                employees: <span className="tabular">{p.employeeCount ? fmtNum(p.employeeCount, lang) : "–"}</span>,
                risk: <EnumBadge kind="riskLevel" value={p.riskLevel} labels={d.enums.riskLevel} />,
                contact: p.contactName ?? "–",
                lead: <Person name={p.leadUserId ? uname.get(p.leadUserId) : null} />,
                opps: <span>{fmtNum(po.length, lang)} · <Ltr>{fmtMoney(sum, currency, lang)}</Ltr></span>,
              },
            };
          })}
          filters={[{ key: "risk", label: d.fields.riskLevel, options: enumOptions(d.enums.riskLevel) }]}
        />
      </Card>
    </>
  );
}
