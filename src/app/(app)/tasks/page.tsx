import Link from "next/link";
import { Plus } from "lucide-react";
import { PlanForm, TaskForm } from "@/components/forms";
import { TasksTable } from "@/components/tables";
import { Bar, EnumBadge, Ltr } from "@/components/ui/bits";
import { buttonClass } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Card, CardHeader, PageHeader } from "@/components/ui/surface";
import { pageContext } from "@/lib/page-context";
import { listClients, listPlans, listTasks, listUsers } from "@/services/data";

export const metadata = { title: "משימות ותוכניות עבודה" };

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ mine?: string; all?: string }> }) {
  const { mine, all } = await searchParams;
  const { actor, t: d, lang } = await pageContext();
  const [clients, users, plans] = await Promise.all([listClients(actor, ["active", "paused", "prospect"]), listUsers(), listPlans(actor)]);
  const tasks = await listTasks(actor, { assigneeId: mine ? actor.id : undefined, openOnly: !all });
  const cl = clients.map((c) => ({ id: c.id, name: c.name }));
  const people = users.filter((u) => u.status === "active").map((u) => ({ id: u.id, name: u.name }));
  const allTasks = await listTasks(actor);
  const cname = new Map(clients.map((c) => [c.id, c.name]));
  return (
    <>
      <PageHeader
        title={d.tasks.title}
        description={d.tasks.subtitle}
        actions={
          <>
            <Link href={mine ? "/tasks" : "/tasks?mine=1"} className={buttonClass(mine ? "subtle" : "secondary")}>{d.tasks.onlyMine}</Link>
            <Link href={all ? "/tasks" : "/tasks?all=1"} className={buttonClass(all ? "subtle" : "secondary")}>{all ? d.overview.openTasks : `${d.common.all} (${d.enums.taskStatus.done})`}</Link>
            {actor.permissions.has("task.write") && (
              <Modal trigger={<><Plus className="size-4" />{d.tasks.new}</>} title={d.tasks.new} wide closeLabel={d.common.close}>
                <TaskForm d={d} lang={lang} clients={cl} users={people} />
              </Modal>
            )}
          </>
        }
      />
      <Card>
        <TasksTable d={d} lang={lang} clients={cl} users={people} tasks={tasks} />
      </Card>
      <Card className="mt-5">
        <CardHeader
          title={d.tasks.plansTitle}
          action={actor.permissions.has("task.write") && (
            <Modal trigger={<><Plus className="size-3.5" />{d.tasks.newPlan}</>} title={d.tasks.newPlan} variant="subtle" size="sm" closeLabel={d.common.close}><PlanForm d={d} clients={cl} /></Modal>
          )}
        />
        <ul className="grid divide-y divide-border md:grid-cols-2 md:divide-y-0">
          {plans.map((p) => {
            const pt = allTasks.filter((x) => x.planId === p.id && !x.parentId);
            const done = pt.filter((x) => x.status === "done").length;
            return (
              <li key={p.id} className="flex flex-col gap-1.5 border-border px-5 py-3 md:border-b md:odd:border-e">
                <div className="flex items-center justify-between gap-3">
                  <Link href={`/clients/${p.clientId}?tab=tasks`} className="truncate text-[13px] font-medium hover:text-primary" dir="auto">{p.title}</Link>
                  <EnumBadge kind="planStatus" value={p.status} labels={d.enums.planStatus} />
                </div>
                <div className="flex items-center gap-2 text-xs text-muted">
                  <span className="w-40 truncate">{cname.get(p.clientId)}</span>
                  <Bar value={done} max={pt.length || 1} tone="success" />
                  <Ltr>{done}/{pt.length}</Ltr>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
