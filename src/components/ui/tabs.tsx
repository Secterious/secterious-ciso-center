import Link from "next/link";
import { cn } from "./cn";

export function Tabs({ items, active }: { items: { key: string; label: string; href: string; count?: number }[]; active: string }) {
  return (
    <nav className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border" aria-label="Sections">
      {items.map((i) => {
        const on = i.key === active;
        return (
          <Link
            key={i.key}
            href={i.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "relative flex h-10 items-center gap-2 whitespace-nowrap px-3 text-[13px] font-medium transition-colors",
              on ? "text-fg" : "text-muted hover:text-fg",
            )}
          >
            {i.label}
            {i.count !== undefined && <span className="tabular rounded bg-bg-subtle px-1.5 text-[11px] text-muted">{i.count}</span>}
            {on && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" aria-hidden />}
          </Link>
        );
      })}
    </nav>
  );
}
