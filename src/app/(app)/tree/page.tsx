import { OrgTree, type TreeNode } from "@/components/tree/org-tree";
import { Card, PageHeader } from "@/components/ui/surface";
import { DOMAINS, label } from "@/lib/catalog";
import { fmtDate, todayIL } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { allMemberships, listClients, listTasks, listUsers } from "@/services/data";

export const metadata = { title: "עץ ניהול CISO" };

export default async function TreePage() {
  const { actor, t: d, lang } = await pageContext();
  const [users, clients, tasks, members] = await Promise.all([listUsers(), listClients(actor, ["active", "paused"]), listTasks(actor), allMemberships()]);
  const today = todayIL();
  const visible = new Set(clients.map((c) => c.id));
  const staff = users.filter((u) => u.status === "active" && ["ciso_head", "vciso", "analyst"].includes(u.role));
  const rank = { ciso_head: 0, vciso: 1, analyst: 2 } as Record<string, number>;
  staff.sort((a, b) => rank[a.role] - rank[b.role] || a.name.localeCompare(b.name, "he"));

  const taskBadge = (s: (typeof tasks)[number]): TreeNode["badge"] => {
    if (s.status !== "done" && s.dueDate && s.dueDate < today) return { text: d.common.overdue, tone: "danger" };
    const tone = ({ todo: "neutral", in_progress: "primary", review: "warning", blocked: "danger", done: "success" } as const)[s.status];
    return { text: d.enums.taskStatus[s.status], tone };
  };

  const employeeNodes: TreeNode[] = staff.map((u) => {
    const myClients = clients.filter((c) => c.leadUserId === u.id || members.some((m) => m.userId === u.id && m.clientId === c.id));
    const clientNodes: TreeNode[] = myClients.map((c) => {
      const mine = tasks.filter((x) => x.clientId === c.id && !x.parentId && x.assigneeId === u.id);
      const domainKeys = [...new Set(mine.map((x) => x.domainKey))];
      return {
        id: `${u.id}:${c.id}`,
        kind: "client",
        label: c.name,
        sub: `${c.sector} · ${mine.filter((x) => x.status !== "done").length} ${d.overview.openTasks}`,
        href: `/clients/${c.id}`,
        badge: c.leadUserId === u.id ? { text: d.fields.lead, tone: "primary" } : undefined,
        children: domainKeys.map((dk) => ({
          id: `${u.id}:${c.id}:${dk}`,
          kind: "domain",
          label: label(DOMAINS, dk, lang),
          sub: `${mine.filter((x) => x.domainKey === dk).length} ${d.tree.tasksCount}`,
          children: mine.filter((x) => x.domainKey === dk).map((x) => {
            const subs = tasks.filter((s) => s.parentId === x.id);
            return {
              id: x.id,
              kind: "task",
              label: x.title,
              sub: `${d.fields.dueDate}: ${fmtDate(x.dueDate)}${subs.length ? ` · ${subs.length} ${d.tree.subtasks}` : ""}`,
              href: `/tasks/${x.id}`,
              badge: taskBadge(x),
              children: subs.map((s) => ({ id: s.id, kind: "subtask", label: s.title, sub: users.find((p) => p.id === s.assigneeId)?.name, href: `/tasks/${s.id}`, badge: taskBadge(s) })),
            } satisfies TreeNode;
          }),
        })),
      };
    });
    const open = tasks.filter((x) => x.assigneeId === u.id && x.status !== "done" && visible.has(x.clientId)).length;
    return {
      id: u.id,
      kind: "employee",
      label: u.name,
      sub: `${u.title ?? d.roles[u.role]} · ${myClients.length} ${d.tree.clientsCount}`,
      badge: { text: `${open} ${d.tree.tasksCount}`, tone: open > 12 ? "warning" : "neutral" },
      children: clientNodes,
    };
  });

  const root: TreeNode = {
    id: "secterious",
    kind: "company",
    label: d.brand.company,
    sub: "SECTERIOUS Cyber Security",
    children: [{ id: "dept", kind: "dept", label: d.brand.dept, sub: `${staff.length} ${d.tree.employees} · ${clients.length} ${d.tree.clientsCount}`, children: employeeNodes }],
  };

  return (
    <>
      <PageHeader title={d.tree.title} description={d.tree.subtitle} />
      <Card>
        <OrgTree root={root} labels={{ expandAll: d.tree.expandAll, collapseAll: d.tree.collapseAll, filter: d.tree.filterPlaceholder, levels: d.tree.levels, noResults: d.common.noResults }} />
      </Card>
    </>
  );
}
