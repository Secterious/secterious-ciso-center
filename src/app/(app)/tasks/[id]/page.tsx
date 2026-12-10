import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { addCommentAction, deleteTaskAction, setTaskStatusAction } from "@/app/actions/crud";
import { TaskForm, TimeForm } from "@/components/forms";
import { ActionForm } from "@/components/ui/action-form";
import { Avatar, Bar, EnumBadge, Ltr, Person } from "@/components/ui/bits";
import { Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { Submit } from "@/components/ui/submit";
import { Card, CardHeader, PageHeader } from "@/components/ui/surface";
import { DOMAINS, label } from "@/lib/catalog";
import { fmtDate, fmtDateTime, fmtNum, todayIL } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { getClient, getTask, listPlans, listTasks, listTime, listUsers, taskComments } from "@/services/data";

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { actor, t: d, lang } = await pageContext();
  const task = await getTask(actor, id);
  if (!task) notFound();
  const [client, users, siblings, comments, plans, time] = await Promise.all([
    getClient(actor, task.clientId), listUsers(), listTasks(actor, { clientId: task.clientId }), taskComments(id), listPlans(actor, task.clientId), listTime(actor, { clientId: task.clientId }),
  ]);
  const uname = new Map(users.map((u) => [u.id, u.name]));
  const people = users.filter((u) => u.status === "active").map((u) => ({ id: u.id, name: u.name }));
  const subs = siblings.filter((x) => x.parentId === id);
  const parent = task.parentId ? siblings.find((x) => x.id === task.parentId) : null;
  const canWrite = actor.permissions.has("task.write");
  const canStatus = canWrite || (task.assigneeId === actor.id && actor.permissions.has("task.write_own"));
  const canComment = canWrite || actor.permissions.has("task.write_own");
  const cl = client ? [{ id: client.id, name: client.name }] : [];
  const spent = time.filter((e) => e.taskId === id).reduce((s, e) => s + e.hours, 0);
  const late = task.dueDate && task.dueDate < todayIL() && task.status !== "done";
  return (
    <>
      <PageHeader
        eyebrow={
          <span className="flex flex-wrap items-center gap-1.5">
            <Link href="/tasks" className="hover:text-primary">{d.nav.tasks}</Link> /
            <Link href={`/clients/${task.clientId}?tab=tasks`} className="hover:text-primary">{client?.name}</Link> /
            <span>{label(DOMAINS, task.domainKey, lang)}</span>
            {parent && <> / <Link href={`/tasks/${parent.id}`} className="hover:text-primary" dir="auto">{parent.title}</Link></>}
          </span>
        }
        title={<span dir="auto">{task.title}</span>}
        actions={
          <>
            {canWrite && (
              <Modal trigger={<><Pencil className="size-4" />{d.common.edit}</>} title={d.common.edit} variant="secondary" wide closeLabel={d.common.close}>
                <TaskForm d={d} lang={lang} clients={cl} users={people} plans={plans} clientId={task.clientId} task={task} />
              </Modal>
            )}
            {canWrite && (
              <ActionForm action={deleteTaskAction} confirm={d.common.confirmDelete}>
                <input type="hidden" name="id" value={id} />
                <Submit variant="danger"><Trash2 className="size-4" />{d.common.delete}</Submit>
              </ActionForm>
            )}
          </>
        }
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader title={d.common.details} />
            <div className="px-5 py-4">
              {task.description ? <p className="text-[14px] leading-relaxed whitespace-pre-wrap" dir="auto">{task.description}</p> : <p className="text-sm text-faint">{d.common.noData}</p>}
            </div>
          </Card>
          {!task.parentId && (
            <Card>
              <CardHeader
                title={`${d.tasks.subtasks} (${subs.filter((s) => s.status === "done").length}/${subs.length})`}
                action={canWrite && (
                  <Modal trigger={<><Plus className="size-3.5" />{d.tasks.newSub}</>} title={d.tasks.newSub} variant="subtle" size="sm" wide closeLabel={d.common.close}>
                    <TaskForm d={d} lang={lang} clients={cl} users={people} clientId={task.clientId} parentId={id} domainKey={task.domainKey} />
                  </Modal>
                )}
              />
              <ul className="divide-y divide-border">
                {subs.length === 0 && <li className="px-5 py-6 text-center text-[13px] text-muted">{d.common.noData}</li>}
                {subs.map((s) => (
                  <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto_90px] items-center gap-3 px-5 py-2.5 text-[13px]">
                    <Link href={`/tasks/${s.id}`} className="truncate hover:text-primary" dir="auto">{s.title}</Link>
                    <Person name={s.assigneeId ? uname.get(s.assigneeId) : null} />
                    <EnumBadge kind="taskStatus" value={s.status} labels={d.enums.taskStatus} />
                    <span className="tabular text-xs text-muted">{fmtDate(s.dueDate)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card>
            <CardHeader title={d.tasks.comments} />
            <ul className="flex flex-col gap-4 px-5 py-4">
              {comments.length === 0 && <li className="text-center text-[13px] text-muted">{d.common.noData}</li>}
              {comments.map((c) => {
                const n = c.userId ? uname.get(c.userId) ?? "?" : "?";
                return (
                  <li key={c.id} className="flex gap-3">
                    <Avatar name={n} size={8} />
                    <div className="min-w-0 flex-1 rounded-lg bg-surface-2 px-3.5 py-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs"><span className="font-semibold text-fg">{n}</span><span className="tabular text-faint">{fmtDateTime(c.createdAt)}</span></div>
                      <p className="mt-1 text-[13.5px] leading-relaxed whitespace-pre-wrap" dir="auto">{c.body}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
            {canComment && (
              <ActionForm action={addCommentAction} className="flex flex-col gap-2 border-t border-border px-5 py-3" reset>
                <input type="hidden" name="taskId" value={id} />
                <Textarea name="body" required placeholder={d.tasks.commentPlaceholder} dir="auto" aria-label={d.tasks.addComment} />
                <div className="flex justify-end"><Submit size="sm">{d.tasks.addComment}</Submit></div>
              </ActionForm>
            )}
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader title={d.tasks.changeStatus} />
            <div className="flex flex-wrap gap-1.5 px-5 py-4">
              {(Object.keys(d.enums.taskStatus) as (keyof typeof d.enums.taskStatus)[]).map((s) => (
                <ActionForm key={s} action={setTaskStatusAction}>
                  <input type="hidden" name="id" value={id} />
                  <input type="hidden" name="status" value={s} />
                  <button disabled={!canStatus || task.status === s} className={`rounded-md border px-2.5 py-1 text-[12.5px] transition-colors ${task.status === s ? "border-primary bg-primary text-primary-fg" : "border-border-strong hover:bg-bg-subtle disabled:opacity-50"}`}>{d.enums.taskStatus[s]}</button>
                </ActionForm>
              ))}
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border px-5 py-4 text-[13px]">
              <dt className="text-muted">{d.fields.client}</dt><dd>{client?.name}</dd>
              <dt className="text-muted">{d.fields.domain}</dt><dd>{label(DOMAINS, task.domainKey, lang)}</dd>
              <dt className="text-muted">{d.fields.assignee}</dt><dd><Person name={task.assigneeId ? uname.get(task.assigneeId) : null} /></dd>
              <dt className="text-muted">{d.fields.priority}</dt><dd><EnumBadge kind="priority" value={task.priority} labels={d.enums.priority} dot={false} /></dd>
              <dt className="text-muted">{d.fields.dueDate}</dt><dd className={`tabular ${late ? "font-semibold text-danger" : ""}`}>{fmtDate(task.dueDate)}</dd>
              <dt className="text-muted">{d.fields.plan}</dt><dd dir="auto">{plans.find((p) => p.id === task.planId)?.title ?? "–"}</dd>
              <dt className="text-muted">{d.fields.estimate}</dt><dd><Ltr>{task.estimateHours ?? "–"}</Ltr></dd>
              <dt className="text-muted">{d.fields.reported}</dt>
              <dd className="flex items-center gap-2"><Ltr>{fmtNum(spent, lang, 1)}</Ltr>{task.estimateHours ? <Bar value={spent} max={task.estimateHours} /> : null}</dd>
              <dt className="text-muted">{d.fields.createdAt}</dt><dd className="tabular">{fmtDate(task.createdAt)}</dd>
            </dl>
          </Card>
          {actor.permissions.has("time.write_own") && client && (
            <Card>
              <CardHeader title={d.me.quickTime} />
              <div className="px-5 py-4">
                <TimeForm d={d} clients={cl} clientId={client.id} tasks={[{ id: task.id, title: task.title, clientId: task.clientId }]} compact />
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
