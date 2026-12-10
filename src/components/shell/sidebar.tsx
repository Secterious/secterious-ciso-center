"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Bell, BriefcaseBusiness, ChevronsRight, Clock, FileBarChart, Gauge, LayoutDashboard, ListChecks, Network, Radar, Settings, ShieldCheck, Target, TrendingUp, UserRound, Users, UsersRound, Bug,
} from "lucide-react";
import { setSidebarAction } from "@/app/actions/prefs";
import { cn } from "@/components/ui/cn";
import { NAV, type NavKey } from "./nav";

const ICONS: Record<NavKey, typeof Users> = {
  overview: LayoutDashboard,
  tree: Network,
  me: UserRound,
  clients: BriefcaseBusiness,
  prospects: Target,
  tasks: ListChecks,
  systems: ShieldCheck,
  risks: Radar,
  assessments: Bug,
  time: Clock,
  capacity: Gauge,
  opportunities: TrendingUp,
  reports: FileBarChart,
  alerts: Bell,
  users: UsersRound,
  settings: Settings,
};

/**
 * Main navigation. In Hebrew (dir=rtl) the flex layout places it on the right-hand side;
 * all spacing uses logical properties (ps/pe/start/end) so nothing is mirrored by hand.
 */
export function Sidebar({ labels, initialCollapsed, allowed, alertCount }: { labels: Record<string, string>; initialCollapsed: boolean; allowed: NavKey[]; alertCount: number }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [, start] = useTransition();
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    start(() => setSidebarAction(next));
  };
  return (
    <aside
      className={cn(
        "sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-e border-sidebar-border bg-sidebar text-sidebar-fg transition-[width] duration-200 ease-out-soft md:flex",
        collapsed ? "w-[60px]" : "w-[264px]",
      )}
      aria-label={labels.groupCommand}
    >
      <div className={cn("flex h-16 shrink-0 items-center border-b border-sidebar-border", collapsed ? "justify-center" : "gap-2.5 px-4")}>
        {collapsed ? (
          <Image src="/brand/helmet.png" alt="SECTERIOUS" width={760} height={760} className="size-7" />
        ) : (
          <div className="flex min-w-0 flex-col gap-1" dir="ltr">
            <Image src="/brand/logo-white.png" alt="SECTERIOUS" width={1002} height={290} className="h-[20px] w-auto self-start" priority />
            <span className="text-[9.5px] font-semibold tracking-[0.16em] text-white/55">CISO COMMAND CENTER</span>
          </div>
        )}
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        {NAV.map((g) => {
          const items = g.items.filter((i) => allowed.includes(i.key));
          if (!items.length) return null;
          return (
            <div key={g.key} className="mb-3.5">
              {!collapsed && <div className="px-2.5 pb-1.5 text-[11px] font-medium text-white/35">{labels[g.key]}</div>}
              {collapsed && <div className="mx-3 mb-2 h-px bg-sidebar-border" aria-hidden />}
              <ul className="flex flex-col gap-px">
                {items.map((i) => {
                  const Icon = ICONS[i.key];
                  const active = path === i.href || path.startsWith(i.href + "/");
                  return (
                    <li key={i.key}>
                      <Link
                        href={i.href}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? labels[i.key] : undefined}
                        className={cn(
                          "group relative flex h-9 items-center gap-2.5 rounded-md text-[13.5px] transition-colors duration-150",
                          collapsed ? "justify-center" : "px-2.5",
                          active ? "bg-sidebar-active text-sidebar-fg-strong" : "hover:bg-sidebar-hover hover:text-sidebar-fg-strong",
                        )}
                      >
                        {active && <span className="absolute inset-y-1.5 start-0 w-0.5 rounded-full bg-[#4b8bff]" aria-hidden />}
                        <Icon className={cn("size-4 shrink-0", active ? "text-[#7fa6ff]" : "text-white/45 group-hover:text-white/75")} aria-hidden />
                        {!collapsed && <span className="truncate">{labels[i.key]}</span>}
                        {!collapsed && i.key === "alerts" && alertCount > 0 && (
                          <span className="tabular ms-auto rounded-full bg-danger px-1.5 text-[10.5px] leading-[18px] font-semibold text-white">{alertCount}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      <button
        onClick={toggle}
        className={cn("flex h-11 shrink-0 items-center gap-2 border-t border-sidebar-border text-[12px] text-white/45 hover:text-white/80", collapsed ? "justify-center" : "px-4")}
        aria-label={collapsed ? labels.expand : labels.collapse}
      >
        <ChevronsRight className={cn("size-4 transition-transform rtl:rotate-0 ltr:rotate-180", collapsed && "rtl:rotate-180 ltr:rotate-0")} aria-hidden />
        {!collapsed && labels.collapse}
      </button>
    </aside>
  );
}
