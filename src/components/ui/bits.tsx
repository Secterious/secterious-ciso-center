import type { ReactNode } from "react";
import { cn } from "./cn";
import { Badge } from "./surface";

export function Kpi({ label, value, hint, tone = "neutral", icon }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "neutral" | "danger" | "warning" | "success" | "primary"; icon?: ReactNode }) {
  const toneCls = { neutral: "text-fg", danger: "text-danger", warning: "text-warning", success: "text-success", primary: "text-primary" }[tone];
  return (
    <div className="rounded-lg border border-border bg-surface p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2 text-[12.5px] text-muted">
        <span>{label}</span>
        {icon && <span className="text-faint">{icon}</span>}
      </div>
      <div className={cn("tabular mt-1.5 text-[26px] leading-8 font-semibold", toneCls)}>{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

/** Horizontal progress bar. Fills from the start edge, so it grows right-to-left in Hebrew. */
export function Bar({ value, max = 1, tone, className }: { value: number; max?: number; tone?: "primary" | "success" | "warning" | "danger"; className?: string }) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  const auto = tone ?? (pct > 100 ? "danger" : "primary");
  const color = { primary: "bg-primary", success: "bg-success", warning: "bg-warning", danger: "bg-danger" }[auto];
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-bg-subtle", className)} role="presentation">
      <div className={cn("h-full rounded-full", color)} style={{ width: `${pct}%` }} />
    </div>
  );
}

type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "outline";

export const TONES = {
  riskLevel: { low: "success", medium: "warning", high: "danger", critical: "danger" },
  taskStatus: { todo: "neutral", in_progress: "primary", review: "warning", blocked: "danger", done: "success" },
  priority: { low: "neutral", medium: "outline", high: "warning", urgent: "danger" },
  clientStatus: { active: "success", prospect: "primary", paused: "warning", former: "neutral" },
  systemStatus: { active: "success", partial: "warning", planned: "primary", missing: "danger" },
  riskStatus: { open: "danger", treating: "warning", accepted: "neutral", closed: "success" },
  complianceStatus: { compliant: "success", partial: "warning", gap: "danger", not_started: "neutral" },
  assessmentStatus: { planned: "neutral", in_progress: "primary", reporting: "warning", delivered: "success", cancelled: "outline" },
  timeStatus: { draft: "neutral", submitted: "primary", approved: "success", rejected: "danger" },
  oppStage: { lead: "neutral", qualified: "outline", proposal: "primary", negotiation: "warning", won: "success", lost: "danger" },
  planStatus: { draft: "neutral", approved: "primary", active: "success", closed: "outline" },
} satisfies Record<string, Record<string, Tone>>;

export function EnumBadge<K extends keyof typeof TONES>({ kind, value, labels, dot = true }: { kind: K; value: string; labels: Record<string, string>; dot?: boolean }) {
  const tone = (TONES[kind] as Record<string, Tone>)[value] ?? "neutral";
  return <Badge tone={tone} dot={dot}>{labels[value] ?? value}</Badge>;
}

/** Isolates LTR tokens (money, emails, codes) inside Hebrew text. */
export function Ltr({ children, className }: { children: ReactNode; className?: string }) {
  return <bdi className={cn("tabular", className)}>{children}</bdi>;
}

export function Avatar({ name, size = 6 }: { name: string; size?: 6 | 7 | 8 }) {
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("");
  const s = { 6: "size-6 text-[10px]", 7: "size-7 text-[11px]", 8: "size-8 text-xs" }[size];
  return <span className={cn("inline-grid shrink-0 place-items-center rounded-full bg-primary-soft font-semibold text-primary", s)} aria-hidden>{initials}</span>;
}

export function Person({ name }: { name?: string | null }) {
  if (!name) return <span className="text-faint">–</span>;
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <Avatar name={name} />
      <span>{name}</span>
    </span>
  );
}
