"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Building2, ChevronDown, ChevronLeft, FolderTree, ListChecks, Search, ShieldHalf, UserRound, Users, CornerDownLeft } from "lucide-react";
import { normalizeSearch } from "@/lib/format";
import { cn } from "@/components/ui/cn";

export type TreeNode = {
  id: string;
  kind: "company" | "dept" | "employee" | "client" | "domain" | "task" | "subtask";
  label: string;
  sub?: string;
  badge?: { text: string; tone: "danger" | "warning" | "success" | "primary" | "neutral" };
  href?: string;
  children?: TreeNode[];
};

const ICON = { company: Building2, dept: Users, employee: UserRound, client: FolderTree, domain: ShieldHalf, task: ListChecks, subtask: CornerDownLeft };
const KIND_CLS = {
  company: "bg-[#0b1220] text-white",
  dept: "bg-primary text-primary-fg",
  employee: "bg-primary-soft text-primary",
  client: "bg-success-soft text-success",
  domain: "bg-warning-soft text-warning",
  task: "bg-bg-subtle text-muted",
  subtask: "bg-bg-subtle text-faint",
};
const BADGE = { danger: "bg-danger-soft text-danger", warning: "bg-warning-soft text-warning", success: "bg-success-soft text-success", primary: "bg-primary-soft text-primary", neutral: "bg-bg-subtle text-muted" };

function collect(n: TreeNode, out: Set<string>, depth: number, max: number) {
  if (depth < max && n.children?.length) {
    out.add(n.id);
    n.children.forEach((c) => collect(c, out, depth + 1, max));
  }
}

/** Keeps nodes that match, plus their ancestors; returns ids to auto-expand. */
function filterTree(n: TreeNode, q: string, open: Set<string>): TreeNode | null {
  const self = normalizeSearch(`${n.label} ${n.sub ?? ""}`).includes(q);
  const kids = (n.children ?? []).map((c) => filterTree(c, q, open)).filter(Boolean) as TreeNode[];
  if (!self && !kids.length) return null;
  if (kids.length) open.add(n.id);
  return { ...n, children: self && !kids.length ? n.children : kids };
}

/**
 * Native RTL organizational tree. Indentation and connector lines use logical properties
 * (border-inline-start, padding-inline-start), so the tree grows from the right in Hebrew
 * and from the left in English without any mirrored CSS.
 */
export function OrgTree({ root, labels }: { root: TreeNode; labels: { expandAll: string; collapseAll: string; filter: string; levels: string[]; noResults: string } }) {
  const initial = useMemo(() => {
    const s = new Set<string>();
    collect(root, s, 0, 3);
    return s;
  }, [root]);
  const [open, setOpen] = useState<Set<string>>(initial);
  const [q, setQ] = useState("");
  const nq = normalizeSearch(q);
  const view = useMemo(() => {
    if (!nq) return { tree: root, autoOpen: null as Set<string> | null };
    const auto = new Set<string>();
    return { tree: filterTree(root, nq, auto), autoOpen: auto };
  }, [root, nq]);
  const isOpen = (id: string) => (view.autoOpen ? view.autoOpen.has(id) || open.has(id) : open.has(id));
  const toggle = (id: string) => setOpen((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });
  const all = () => {
    const s = new Set<string>();
    collect(root, s, 0, 99);
    setOpen(s);
  };

  const render = (n: TreeNode, depth: number) => {
    const Icon = ICON[n.kind];
    const hasKids = !!n.children?.length;
    const expanded = hasKids && isOpen(n.id);
    const body = (
      <>
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-md", KIND_CLS[n.kind])}><Icon className="size-3.5 rtl:-scale-x-100" aria-hidden /></span>
        <span className="min-w-0">
          <span className={cn("block truncate", n.kind === "subtask" ? "text-[12.5px] text-muted" : "text-[13.5px] font-medium text-fg")} dir="auto">{n.label}</span>
          {n.sub && <span className="block truncate text-[11.5px] text-muted">{n.sub}</span>}
        </span>
        {n.badge && <span className={cn("tabular ms-auto shrink-0 rounded px-1.5 text-[11px] leading-5 font-medium", BADGE[n.badge.tone])}>{n.badge.text}</span>}
      </>
    );
    return (
      <li key={n.id} role="treeitem" aria-selected={false} aria-expanded={hasKids ? expanded : undefined} aria-level={depth + 1} className="relative">
        <div className="group flex items-center gap-1">
          {hasKids ? (
            <button type="button" onClick={() => toggle(n.id)} className="grid size-6 shrink-0 place-items-center rounded text-faint hover:bg-bg-subtle hover:text-fg" aria-label={expanded ? labels.collapseAll : labels.expandAll}>
              <ChevronDown className={cn("size-4 transition-transform", !expanded && "rtl:rotate-90 ltr:-rotate-90")} />
            </button>
          ) : <span className="size-6 shrink-0" />}
          {n.href ? (
            <Link href={n.href} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-surface-2">{body}</Link>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-2 py-1.5">{body}</div>
          )}
        </div>
        {expanded && (
          <ul role="group" className="ms-3 border-s border-dashed border-border-strong ps-4">
            {n.children!.map((c) => render(c, depth + 1))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} dir="auto" placeholder={labels.filter} aria-label={labels.filter} className="h-8 w-full rounded-md border border-border-strong bg-surface ps-8 pe-2 text-[13px] focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-[var(--ring)]" />
        </div>
        <button type="button" onClick={all} className="h-8 rounded-md border border-border-strong px-3 text-[12.5px] hover:bg-bg-subtle">{labels.expandAll}</button>
        <button type="button" onClick={() => setOpen(new Set([root.id]))} className="h-8 rounded-md border border-border-strong px-3 text-[12.5px] hover:bg-bg-subtle">{labels.collapseAll}</button>
        <ol className="ms-auto hidden flex-wrap items-center gap-1 text-[11.5px] text-muted lg:flex" aria-hidden>
          {labels.levels.map((l, i) => (
            <li key={l} className="flex items-center gap-1">
              <span className={cn("rounded px-1.5 py-0.5", KIND_CLS[(["company", "dept", "employee", "client", "domain", "task"] as const)[i]])}>{l}</span>
              {i < labels.levels.length - 1 && <ChevronLeft className="size-3 text-faint ltr:rotate-180" />}
            </li>
          ))}
        </ol>
      </div>
      <div className="overflow-x-auto p-4">
        {view.tree ? <ul role="tree" className="max-w-[920px] min-w-[560px]">{render(view.tree, 0)}</ul> : <p className="py-10 text-center text-sm text-muted">{labels.noResults}</p>}
      </div>
    </div>
  );
}
