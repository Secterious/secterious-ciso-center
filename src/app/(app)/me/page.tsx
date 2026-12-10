import Link from "next/link";
import { setTaskStatusAction } from "@/app/actions/crud";
import { TimeForm } from "@/components/forms";
import { ActionForm } from "@/components/ui/action-form";
import { Bar, EnumBadge, Kpi, Ltr } from "@/components/ui/bits";
import { Select } from "@/components/ui/form";
import { Submit } from "@/components/ui/submit";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/ui/surface";
import { DOMAINS, label } from "@/lib/catalog";
import { addDays, fmtDate, fmtNum, fmtPct, todayIL, weekStart } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { listClients, listTasks, listTime, listUsers } from "@/services/data";

export const metadata = { title: "סביבת העבודה שלי" };

export default async function MePage() {
  const { actor, t: d, lang } = await pageContext();
  const today = todayIL();
  const from = weekStart(today);
  const [tasks, clients, week, users] = await Promise.all([
    listTasks(actor, { assigneeId: actor.id, openOnly: true }),
    listClients(actor, ["active", "paused", "prospect"]),
    listTime(actor, { userId: actor.id, from, to: addDays(from, 6) }),
    listUsers(),
  ]);
  const me = users.find((u) => u.id === actor.id)!;
  const cname = new Map(clients.map((c) => [c.id, c.name]));
  const myClients = clients.filter((c) => c.status !== "prospect" && (c.leadUserId === actor.id || tasks.some((x) => x.clientId === c.id)));
  const hours = week.reduce((s, e) => s + e.hours, 0);
  const overdue = tasks.filter((x) => x.dueDate && x.dueDate < today);
  const prio = { urgent: 0, high: 1, medium: 2, low: 3 };
  const sorted = [...tasks].sort((a, b) => (a.dueDate ?? "9").localeCompare(b.dueDate ?? "9") || prio[a.priority] - prio[b.priority]);
  return (
    <>
      <PageHeader title={d.me.title} description={d.me.subtitle} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label={d.me.myTasks} value={fmtNum(tasks.length, lang)} />
        <Kpi label={d.common.overdue} value={fmtNum(overdue.length, lang)} tone={overdue.length ? "danger" : "success"} />
        <Kpi label={d.me.myWeek} value={<Ltr>{fmtNum(hours, lang, 1)}</Ltr>} hint={<>{fmtPct(me.weeklyCapacityHours ? hours / me.weeklyCapacityHours : 0, lang)} {d.common.of} <Ltr>{me.weeklyCapacityHours}</Ltr></>} />
        <Kpi label={d.me.myClients} value={fmtNum(myClients.length, lang)} />
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title={d.me.myTasks} action={<Link href="/tasks?mine=1" className="text-xs text-primary hover:underline">{d.nav.tasks}</Link>} />
          {sorted.length === 0 ? <EmptyState title={d.me.noTasks} /> : (
            <ul className="divide-y divide-border">
              {sorted.map((x) => {
                const late = x.dueDate && x.dueDate < today;
                return (
                  <li key={x.id} className="grid grid-cols-1 items-center gap-2 px-5 py-3 md:grid-cols-[minmax(0,1fr)_auto]">
                    <div className="min-w-0">
                      <Link href={`/tasks/${x.id}`} className="block truncate text-[13.5px] font-medium hover:text-primary" dir="auto">{x.title}</Link>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span>{cname.get(x.clientId)}</span>·<span>{label(DOMAINS, x.domainKey, lang)}</span>·
                        <span className={`tabular ${late ? "font-semibold text-danger" : ""}`}>{fmtDate(x.dueDate)}</span>
                        <EnumBadge kind="priority" value={x.priority} labels={d.enums.priority} dot={false} />
                      </div>
                    </div>
                    <ActionForm action={setTaskStatusAction} className="flex items-center gap-1.5">
                      <input type="hidden" name="id" value={x.id} />
                      <Select name="status" defaultValue={x.status} className="h-8 w-32 text-[12.5px]" aria-label={d.tasks.changeStatus}>
                        {Object.entries(d.enums.taskStatus).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </Select>
                      <Submit size="sm" variant="secondary">{d.common.save}</Submit>
                    </ActionForm>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <div className="flex flex-col gap-5">
          {actor.permissions.has("time.write_own") && (
            <Card>
              <CardHeader title={d.me.quickTime} />
              <div className="px-5 py-4"><TimeForm d={d} clients={myClients.map((c) => ({ id: c.id, name: c.name }))} tasks={tasks.map((x) => ({ id: x.id, title: x.title, clientId: x.clientId }))} compact /></div>
            </Card>
          )}
          <Card>
            <CardHeader title={d.me.myClients} />
            <ul className="divide-y divide-border">
              {myClients.map((c) => {
                const n = tasks.filter((x) => x.clientId === c.id).length;
                return (
                  <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_100px_32px] items-center gap-3 px-5 py-2.5 text-[13px]">
                    <Link href={`/clients/${c.id}`} className="truncate hover:text-primary">{c.name}</Link>
                    <Bar value={n} max={Math.max(1, tasks.length)} />
                    <Ltr className="text-xs text-muted">{n}</Ltr>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
