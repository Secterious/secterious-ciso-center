import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { reviewTimeAction } from "@/app/actions/crud";
import { TimeForm } from "@/components/forms";
import { TimeTable } from "@/components/tables";
import { ActionForm } from "@/components/ui/action-form";
import { Ltr } from "@/components/ui/bits";
import { buttonClass } from "@/components/ui/button";
import { Submit } from "@/components/ui/submit";
import { Card, CardHeader, PageHeader } from "@/components/ui/surface";
import { addDays, fmtDate, fmtNum, todayIL, weekStart } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { listClients, listTasks, listTime, listUsers } from "@/services/data";

export const metadata = { title: "דיווח שעות עבודה" };

export default async function TimePage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { week } = await searchParams;
  const { actor, t: d, lang } = await pageContext();
  const today = todayIL();
  const from = weekStart(week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? week : today);
  const to = addDays(from, 6);
  const [clients, users, tasks] = await Promise.all([listClients(actor, ["active", "paused", "prospect"]), listUsers(), listTasks(actor, { openOnly: true })]);
  const cl = clients.map((c) => ({ id: c.id, name: c.name }));
  const people = users.map((u) => ({ id: u.id, name: u.name }));
  const mine = await listTime(actor, { userId: actor.id, from, to });
  const days = Array.from({ length: 6 }, (_, i) => addDays(from, i)); // Sunday..Friday
  const clientIds = [...new Set(mine.map((e) => e.clientId))];
  const cell = (cid: string, day: string) => mine.filter((e) => e.clientId === cid && e.workDate === day).reduce((s, e) => s + e.hours, 0);
  const dayTotal = (day: string) => mine.filter((e) => e.workDate === day).reduce((s, e) => s + e.hours, 0);
  const weekTotal = mine.reduce((s, e) => s + e.hours, 0);
  const approver = actor.permissions.has("time.approve");
  const pending = approver ? (await listTime(actor, { status: "submitted" })).filter((e) => e.userId !== actor.id) : [];
  const uname = new Map(users.map((u) => [u.id, u.name]));
  const cname = new Map(clients.map((c) => [c.id, c.name]));
  const all = actor.permissions.has("time.read_all") ? await listTime(actor, { from: addDays(from, -21), to }) : await listTime(actor, { userId: actor.id, from: addDays(from, -21), to });
  const taskTitles = new Map((await listTasks(actor)).map((x) => [x.id, x.title]));
  return (
    <>
      <PageHeader title={d.time.title} description={d.time.subtitle} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader
            title={<span>{d.time.weekOf} <bdi className="tabular">{fmtDate(from)} – {fmtDate(addDays(from, 5))}</bdi></span>}
            action={
              <div className="flex items-center gap-1">
                <Link href={`/time?week=${addDays(from, -7)}`} className={buttonClass("ghost", "sm")} aria-label={d.time.prevWeek} title={d.time.prevWeek}><ChevronRight className="size-4 ltr:rotate-180" /></Link>
                <Link href="/time" className={buttonClass("ghost", "sm")}>{d.common.thisWeek}</Link>
                <Link href={`/time?week=${addDays(from, 7)}`} className={buttonClass("ghost", "sm")} aria-label={d.time.nextWeek} title={d.time.nextWeek}><ChevronLeft className="size-4 ltr:rotate-180" /></Link>
              </div>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr>
                  <th className="h-10 border-b border-border bg-surface-2 px-4 text-start text-xs font-medium text-muted">{d.fields.client}</th>
                  {days.map((day, i) => (
                    <th key={day} className={`h-10 border-b border-border bg-surface-2 px-2 text-center text-xs font-medium ${day === today ? "text-primary" : "text-muted"}`}>
                      <div>{d.time.days[i]}</div>
                      <div className="tabular font-normal">{fmtDate(day).slice(0, 5)}</div>
                    </th>
                  ))}
                  <th className="h-10 border-b border-border bg-surface-2 px-3 text-center text-xs font-medium text-muted">{d.common.total}</th>
                </tr>
              </thead>
              <tbody>
                {clientIds.length === 0 && <tr><td colSpan={8} className="px-4 py-8 text-center text-muted">{d.common.noData}</td></tr>}
                {clientIds.map((cid) => (
                  <tr key={cid}>
                    <td className="h-10 border-b border-border px-4">{cname.get(cid)}</td>
                    {days.map((day) => { const h = cell(cid, day); return <td key={day} className={`tabular border-b border-border text-center ${h ? "" : "text-faint"}`}>{h ? fmtNum(h, lang, 2) : "·"}</td>; })}
                    <td className="tabular border-b border-border text-center font-medium">{fmtNum(mine.filter((e) => e.clientId === cid).reduce((s, e) => s + e.hours, 0), lang, 2)}</td>
                  </tr>
                ))}
                <tr className="bg-surface-2 font-semibold">
                  <td className="h-10 px-4">{d.time.weekTotal}</td>
                  {days.map((day) => <td key={day} className="tabular text-center">{dayTotal(day) ? fmtNum(dayTotal(day), lang, 2) : ""}</td>)}
                  <td className="tabular text-center text-primary">{fmtNum(weekTotal, lang, 2)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
        {actor.permissions.has("time.write_own") && (
          <Card>
            <CardHeader title={d.time.report} />
            <div className="px-5 py-4"><TimeForm d={d} clients={cl} tasks={tasks.map((x) => ({ id: x.id, title: x.title, clientId: x.clientId }))} compact /></div>
          </Card>
        )}
      </div>

      {approver && (
        <Card className="mt-5">
          <CardHeader title={`${d.time.pendingApproval} (${pending.length})`} />
          {pending.length === 0 ? <p className="px-5 py-6 text-center text-[13px] text-muted">{d.common.noData}</p> : (
            <ActionForm action={reviewTimeAction} className="flex flex-col">
              <div className="max-h-96 overflow-y-auto">
                <table className="w-full border-collapse text-[13px]">
                  <tbody>
                    {pending.map((e) => (
                      <tr key={e.id} className="hover:bg-surface-2">
                        <td className="w-10 border-b border-border ps-4"><input type="checkbox" name="ids" value={e.id} defaultChecked className="size-4 accent-[var(--primary)]" aria-label={e.description} /></td>
                        <td className="tabular h-10 border-b border-border px-3">{fmtDate(e.workDate)}</td>
                        <td className="border-b border-border px-3">{uname.get(e.userId)}</td>
                        <td className="border-b border-border px-3 text-muted">{cname.get(e.clientId)}</td>
                        <td className="border-b border-border px-3" dir="auto">{e.description}</td>
                        <td className="border-b border-border px-3"><Ltr className="font-medium">{fmtNum(e.hours, lang, 2)}</Ltr></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
                <button name="decision" value="rejected" className={buttonClass("danger", "sm")}>{d.time.reject}</button>
                <Submit size="sm">{d.time.approve}</Submit>
                <input type="hidden" name="decision" value="approved" />
              </div>
            </ActionForm>
          )}
        </Card>
      )}

      <Card className="mt-5">
        <CardHeader title={actor.permissions.has("time.read_all") ? d.time.allEntries : d.time.myEntries} />
        <TimeTable d={d} lang={lang} clients={cl} users={people} rows={all} showUser={actor.permissions.has("time.read_all")} tasks={taskTitles} />
      </Card>
    </>
  );
}
