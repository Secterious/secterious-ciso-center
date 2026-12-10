import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { AlertTriangle, BellRing, CalendarClock, Clock, FileWarning, Gauge, ShieldAlert } from "lucide-react";
import { markAllReadAction } from "@/app/actions/prefs";
import { Ltr } from "@/components/ui/bits";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui/surface";
import { getDb, t } from "@/db";
import { FRAMEWORKS, label } from "@/lib/catalog";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { computeAlerts, type AlertItem } from "@/services/data";

export const metadata = { title: "התראות" };

const ICON: Record<AlertItem["kind"], typeof Clock> = { overdueTask: Clock, criticalRisk: ShieldAlert, renewal: CalendarClock, audit: FileWarning, contractEnd: CalendarClock, overload: Gauge, pendingTime: AlertTriangle };

export default async function AlertsPage() {
  const { actor, t: d, lang } = await pageContext();
  const alerts = await computeAlerts(actor);
  const db = await getDb();
  const notes = await db.select().from(t.notifications).where(eq(t.notifications.userId, actor.id)).orderBy(desc(t.notifications.createdAt)).limit(50);
  const groups = (Object.keys(ICON) as AlertItem["kind"][]).map((k) => ({ k, items: alerts.filter((a) => a.kind === k) })).filter((g) => g.items.length);
  return (
    <>
      <PageHeader title={d.alerts.title} description={d.alerts.subtitle} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title={`${d.alerts.system} (${alerts.length})`} />
          {groups.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted">{d.alerts.none}</p>}
          {groups.map((g) => {
            const Icon = ICON[g.k];
            return (
              <section key={g.k} className="border-b border-border last:border-0">
                <h3 className="flex items-center gap-2 bg-surface-2 px-5 py-2 text-[12.5px] font-semibold text-muted">
                  <Icon className="size-4" aria-hidden />{d.alerts[g.k]}<Badge tone={g.items[0].severity === "danger" ? "danger" : g.items[0].severity === "warning" ? "warning" : "primary"}>{g.items.length}</Badge>
                </h3>
                <ul className="divide-y divide-border">
                  {g.items.slice(0, 12).map((a, i) => (
                    <li key={i}>
                      <Link href={a.href} className="flex items-center gap-3 px-5 py-2.5 text-[13px] hover:bg-surface-2">
                        <span className={`size-2 shrink-0 rounded-full ${a.severity === "danger" ? "bg-danger" : a.severity === "warning" ? "bg-warning" : "bg-primary"}`} aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium" dir="auto">{a.kind === "audit" ? label(FRAMEWORKS, a.title, lang) : a.kind === "pendingTime" ? `${a.title} ${d.time.pendingApproval}` : a.title}</span>
                          {a.detail && <span className="block text-xs text-muted">{a.kind === "overload" ? <Ltr>{a.detail}</Ltr> : a.detail}</span>}
                        </span>
                        {a.date && <span className="tabular text-xs text-muted">{fmtDate(a.date)}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </Card>
        <Card>
          <CardHeader
            title={d.alerts.personal}
            action={notes.some((n) => !n.readAt) && <form action={markAllReadAction}><button className="text-xs text-primary hover:underline">{d.common.markAllRead}</button></form>}
          />
          <ul className="divide-y divide-border">
            {notes.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted">{d.common.noData}</li>}
            {notes.map((n) => (
              <li key={n.id}>
                <Link href={n.href ?? "#"} className="flex gap-3 px-5 py-3 hover:bg-surface-2">
                  <BellRing className={`mt-0.5 size-4 shrink-0 ${n.readAt ? "text-faint" : "text-primary"}`} aria-hidden />
                  <span className="min-w-0">
                    <span className={`block text-[13px] ${n.readAt ? "" : "font-semibold"}`} dir="auto">{n.title}</span>
                    {n.body && <span className="block text-xs text-muted" dir="auto">{n.body}</span>}
                    <span className="tabular block text-[11px] text-faint">{fmtDateTime(n.createdAt)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
