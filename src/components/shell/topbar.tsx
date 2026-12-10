"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Bell, LogOut, Monitor, Moon, Search, Sun } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { markAllReadAction, setThemeAction } from "@/app/actions/prefs";
import { cn } from "@/components/ui/cn";
import { LangSwitch } from "./lang-switch";

type Notif = { id: string; title: string; body: string | null; href: string | null; read: boolean; at: string };

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function Menu({ children, className }: { children: ReactNode; className?: string }) {
  return <div role="menu" className={cn("animate-in absolute end-0 top-full z-50 mt-1.5 min-w-56 overflow-hidden rounded-lg border border-border bg-surface p-1 shadow-lg", className)}>{children}</div>;
}

export function Topbar(props: {
  user: { name: string; email: string; roleLabel: string };
  notifications: Notif[];
  theme: string;
  lang: "he" | "en";
  labels: Record<string, string>;
  subtitle: string;
  q?: string;
}) {
  const { labels: l } = props;
  const { open: notifOpen, setOpen: setNotifOpen, ref: notifRef } = usePopover();
  const { open: meOpen, setOpen: setMeOpen, ref: meRef } = usePopover();
  const [, start] = useTransition();
  const unread = props.notifications.filter((n) => !n.read).length;
  const initials = props.user.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("");
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur md:px-6">
      <div className="hidden min-w-0 shrink flex-col xl:flex">
        <span className="ltr self-start whitespace-nowrap text-[11px] font-semibold tracking-[0.14em] text-faint">SECTERIOUS | CISO COMMAND CENTER</span>
        <span className="truncate text-[12.5px] text-muted">{props.subtitle}</span>
      </div>
      <form action="/search" className="relative ms-auto w-full max-w-sm" role="search">
        <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
        <input
          name="q"
          defaultValue={props.q}
          dir="auto"
          placeholder={l.searchPlaceholder}
          aria-label={l.search}
          className="h-9 w-full rounded-md border border-border bg-surface-2 ps-8 pe-3 text-sm text-fg placeholder:text-faint focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-[var(--ring)]"
        />
      </form>
      <LangSwitch lang={props.lang} className="hidden sm:inline-flex" />
      <div className="relative" ref={notifRef}>
        <button onClick={() => setNotifOpen(!notifOpen)} className="relative grid size-9 place-items-center rounded-md text-muted hover:bg-bg-subtle hover:text-fg" aria-label={l.notifications} aria-expanded={notifOpen}>
          <Bell className="size-[18px]" aria-hidden />
          {unread > 0 && <span className="tabular absolute -top-0.5 -end-0.5 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] leading-4 font-semibold text-white">{unread}</span>}
        </button>
        {notifOpen && (
          <Menu className="w-[360px] p-0">
            <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
              <span className="text-[13px] font-semibold">{l.notifications}</span>
              {unread > 0 && <button className="text-xs text-primary hover:underline" onClick={() => start(() => markAllReadAction())}>{l.markAllRead}</button>}
            </div>
            <ul className="max-h-96 overflow-y-auto">
              {props.notifications.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-muted">{l.noData}</li>}
              {props.notifications.map((n) => (
                <li key={n.id} className="border-b border-border last:border-0">
                  <Link href={n.href ?? "/alerts"} onClick={() => setNotifOpen(false)} className="flex gap-2.5 px-3 py-2.5 hover:bg-bg-subtle">
                    <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-primary")} aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium text-fg" dir="auto">{n.title}</span>
                      {n.body && <span className="block text-xs text-muted" dir="auto">{n.body}</span>}
                      <span className="tabular mt-0.5 block text-[11px] text-faint">{n.at}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/alerts" onClick={() => setNotifOpen(false)} className="block border-t border-border px-3 py-2 text-center text-xs text-primary hover:bg-bg-subtle">{l.viewAll}</Link>
          </Menu>
        )}
      </div>
      <div className="relative" ref={meRef}>
        <button onClick={() => setMeOpen(!meOpen)} className="flex items-center gap-2 rounded-md p-1 hover:bg-bg-subtle" aria-expanded={meOpen} aria-label={l.profile}>
          <span className="grid size-8 place-items-center rounded-full bg-primary-soft text-[12px] font-semibold text-primary">{initials}</span>
          <span className="hidden whitespace-nowrap text-start lg:block">
            <span className="block text-[13px] leading-4 font-medium text-fg">{props.user.name}</span>
            <span className="block text-[11.5px] leading-4 text-muted">{props.user.roleLabel}</span>
          </span>
        </button>
        {meOpen && (
          <Menu>
            <div className="border-b border-border px-2.5 py-2">
              <div className="text-[13px] font-medium">{props.user.name}</div>
              <bdi className="block text-xs text-muted">{props.user.email}</bdi>
            </div>
            <div className="px-2.5 pt-2 pb-1 text-[11px] text-faint">{l.theme}</div>
            {([["light", Sun, l.light], ["dark", Moon, l.dark], ["system", Monitor, l.system]] as const).map(([k, Icon, label]) => (
              <button key={k} onClick={() => start(() => setThemeAction(k))} className={cn("flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-start text-[13px] hover:bg-bg-subtle", props.theme === k && "text-primary")}>
                <Icon className="size-4" aria-hidden /> {label}
              </button>
            ))}
            <div className="my-1 h-px bg-border" />
            <form action={logoutAction}>
              <button className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-start text-[13px] text-danger hover:bg-danger-soft">
                <LogOut className="size-4 rtl:rotate-180" aria-hidden /> {l.signOut}
              </button>
            </form>
          </Menu>
        )}
      </div>
    </header>
  );
}
