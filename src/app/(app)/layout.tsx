import { desc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb, t } from "@/db";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { NAV, type NavKey } from "@/components/shell/nav";
import { fmtDateTime } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { computeAlerts } from "@/services/data";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { actor, t: d, theme, lang } = await pageContext();
  const db = await getDb();
  const notes = await db.select().from(t.notifications).where(eq(t.notifications.userId, actor.id)).orderBy(desc(t.notifications.createdAt)).limit(15);
  const alerts = await computeAlerts(actor);
  const collapsed = (await cookies()).get("cc_sidebar")?.value === "1";
  const allowed = NAV.flatMap((g) => g.items).filter((i) => !i.perm || actor.permissions.has(i.perm)).map((i) => i.key) as NavKey[];
  return (
    <div className="flex min-h-screen">
      <Sidebar labels={d.nav} initialCollapsed={collapsed} allowed={allowed} alertCount={alerts.filter((a) => a.severity === "danger").length} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          user={{ name: actor.name, email: actor.email, roleLabel: d.roles[actor.role] }}
          notifications={notes.map((n) => ({ id: n.id, title: n.title, body: n.body, href: n.href, read: !!n.readAt, at: fmtDateTime(n.createdAt) }))}
          theme={theme}
          lang={lang}
          labels={d.common}
          subtitle={d.brand.subtitle}
        />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-7 md:px-8">{children}</main>
      </div>
    </div>
  );
}
