import type { ReactNode } from "react";
import { cn } from "./cn";

type Tone = "primary" | "success" | "warning" | "danger" | "faint" | "accent";
const BG: Record<Tone, string> = { primary: "bg-primary", success: "bg-success", warning: "bg-warning", danger: "bg-danger", faint: "bg-faint", accent: "bg-accent" };
const clamp = (n: number) => Math.max(0, Math.min(100, n));

/** Labeled progress bar with an optional "expected" marker (e.g. where we should be by today). */
export function ProgressRow({ label, value, max = 1, tone = "primary", right, hint, marker }: { label: ReactNode; value: number; max?: number; tone?: Tone; right?: ReactNode; hint?: ReactNode; marker?: number }) {
  const pct = clamp((value / (max || 1)) * 100);
  const mk = marker == null ? null : clamp((marker / (max || 1)) * 100);
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
        <span className="min-w-0 truncate font-medium">{label}</span>
        {right && <span className="tabular shrink-0 text-xs text-muted">{right}</span>}
      </div>
      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-bg-subtle">
        <div className={cn("h-full rounded-full transition-[width]", BG[tone])} style={{ width: `${pct}%` }} />
        {mk != null && <div className="absolute inset-y-0 w-0.5 bg-fg/70" style={{ insetInlineStart: `calc(${mk}% - 1px)` }} aria-hidden />}
      </div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

/** One horizontal bar split into colored segments, with a legend underneath. */
export function StackBar({ parts, emptyLabel }: { parts: { key: string; label: string; value: number; tone: Tone; display?: string }[]; emptyLabel: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div>
      <div className="flex h-3.5 w-full gap-0.5 overflow-hidden rounded-full bg-bg-subtle" role="img" aria-label={parts.map((p) => `${p.label}: ${p.display ?? p.value}`).join(", ")}>
        {total > 0 && parts.filter((p) => p.value > 0).map((p) => <div key={p.key} className={BG[p.tone]} style={{ width: `${(p.value / total) * 100}%` }} />)}
      </div>
      {total === 0 ? (
        <p className="mt-3 text-center text-xs text-muted">{emptyLabel}</p>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-3">
          {parts.map((p) => (
            <li key={p.key} className="flex items-center gap-1.5">
              <span className={cn("size-2.5 shrink-0 rounded-sm", BG[p.tone])} />
              <span className="truncate text-muted">{p.label}</span>
              <span className="tabular ms-auto font-medium">{p.display ?? p.value}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Ranked horizontal bars: label, bar, value. */
export function BarList({ items, max, emptyLabel }: { items: { key: string; label: ReactNode; value: number; display?: ReactNode; tone?: Tone }[]; max?: number; emptyLabel: string }) {
  if (!items.length) return <p className="py-6 text-center text-sm text-muted">{emptyLabel}</p>;
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((i) => (
        <li key={i.key} className="grid grid-cols-[minmax(0,1fr)_minmax(80px,140px)_44px] items-center gap-3 text-[13px]">
          <span className="truncate">{i.label}</span>
          <div className="h-2 overflow-hidden rounded-full bg-bg-subtle">
            <div className={cn("h-full rounded-full", BG[i.tone ?? "primary"])} style={{ width: `${clamp((i.value / top) * 100)}%` }} />
          </div>
          <span className="tabular text-end text-xs text-muted">{i.display ?? i.value}</span>
        </li>
      ))}
    </ul>
  );
}

/** Vertical stacked column chart (two series). In RTL the first column sits on the right. */
export function ColumnChart({ columns, aLabel, bLabel, unit, emptyLabel }: { columns: { key: string; label: string; a: number; b: number; current?: boolean }[]; aLabel: string; bLabel: string; unit: string; emptyLabel: string }) {
  const max = Math.max(...columns.map((c) => c.a + c.b));
  return (
    <div>
      <div className="relative flex h-40 items-end gap-2 border-b border-border">
        {max <= 0 && <p className="absolute inset-0 grid place-items-center text-sm text-muted">{emptyLabel}</p>}
        {columns.map((c) => {
          const total = c.a + c.b;
          return (
            <div key={c.key} className="group flex h-full flex-1 flex-col items-center justify-end" title={`${c.label}: ${total} ${unit}`}>
              <span className={cn("tabular mb-1 text-[11px]", total ? "text-muted" : "text-transparent")}>{Math.round(total * 10) / 10}</span>
              <div className="flex w-full max-w-9 flex-col overflow-hidden rounded-t" style={{ height: max > 0 ? `${(total / max) * 82}%` : 0 }}>
                <div className={cn("w-full", c.current ? "bg-primary/45" : "bg-faint/50")} style={{ height: total ? `${(c.b / total) * 100}%` : 0 }} />
                <div className={cn("w-full flex-1", c.current ? "bg-primary/70" : "bg-primary")} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-2">
        {columns.map((c) => <span key={c.key} className={cn("tabular flex-1 text-center text-[11px]", c.current ? "font-semibold text-fg" : "text-muted")}>{c.label}</span>)}
      </div>
      <div className="mt-3 flex gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-primary" />{aLabel}</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-faint/50" />{bLabel}</span>
      </div>
    </div>
  );
}
