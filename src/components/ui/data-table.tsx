"use client";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react";
import { collator, normalizeSearch, type Lang } from "@/lib/format";
import { cn } from "./cn";

export type Column = { key: string; label: string; sortable?: boolean; className?: string };
export type Row = {
  id: string;
  href?: string;
  cells: Record<string, ReactNode>;
  /** Raw values for sorting. Strings sort with the Hebrew/English collator, numbers numerically. */
  sort?: Record<string, string | number | null>;
  /** Text searched by the search box (normalized: niqqud and final letters folded). */
  text: string;
  facets?: Record<string, string>;
};
export type Filter = { key: string; label: string; options: { value: string; label: string }[] };

/**
 * Client-side table with Hebrew-aware search, facet filters and sorting.
 * Rows arrive already scoped and rendered by the server.
 */
export function DataTable({
  columns, rows, filters = [], lang, labels, initialSort, toolbar, dense,
}: {
  columns: Column[];
  rows: Row[];
  filters?: Filter[];
  lang: Lang;
  labels: { search: string; all: string; noResults: string; results: string; sortAsc: string; sortDesc: string };
  initialSort?: { key: string; dir: "asc" | "desc" };
  toolbar?: ReactNode;
  dense?: boolean;
}) {
  const [q, setQ] = useState("");
  const [facet, setFacet] = useState<Record<string, string>>({});
  const [sort, setSort] = useState(initialSort);
  const coll = useMemo(() => collator(lang), [lang]);
  const index = useMemo(() => rows.map((r) => normalizeSearch(r.text)), [rows]);

  const shown = useMemo(() => {
    const nq = normalizeSearch(q);
    const terms = nq.split(/\s+/).filter(Boolean);
    let out = rows.filter((r, i) => terms.every((tm) => index[i].includes(tm)) && Object.entries(facet).every(([k, v]) => !v || r.facets?.[k] === v));
    if (sort) {
      const dir = sort.dir === "asc" ? 1 : -1;
      out = [...out].sort((a, b) => {
        const x = a.sort?.[sort.key] ?? null;
        const y = b.sort?.[sort.key] ?? null;
        if (x === null && y === null) return 0;
        if (x === null) return 1;
        if (y === null) return -1;
        if (typeof x === "number" && typeof y === "number") return (x - y) * dir;
        return coll.compare(String(x), String(y)) * dir;
      });
    }
    return out;
  }, [rows, index, q, facet, sort, coll]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            dir="auto"
            placeholder={labels.search}
            aria-label={labels.search}
            className="h-8 w-full rounded-md border border-border-strong bg-surface ps-8 pe-2 text-[13px] focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-[var(--ring)]"
          />
        </div>
        {filters.map((f) => (
          <select
            key={f.key}
            aria-label={f.label}
            value={facet[f.key] ?? ""}
            onChange={(e) => setFacet({ ...facet, [f.key]: e.target.value })}
            className="h-8 rounded-md border border-border-strong bg-surface px-2 text-[13px]"
          >
            <option value="">{f.label}: {labels.all}</option>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ))}
        <span className="tabular ms-auto text-xs text-muted">{shown.length} {labels.results}</span>
        {toolbar}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.key === c.key;
                return (
                  <th key={c.key} scope="col" aria-sort={active ? (sort!.dir === "asc" ? "ascending" : "descending") : undefined} className={cn("h-9 border-b border-border bg-surface-2 px-4 text-start text-xs font-medium whitespace-nowrap text-muted", c.className)}>
                    {c.sortable === false ? c.label : (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 hover:text-fg"
                        title={active && sort!.dir === "asc" ? labels.sortDesc : labels.sortAsc}
                        onClick={() => setSort(active && sort!.dir === "asc" ? { key: c.key, dir: "desc" } : { key: c.key, dir: "asc" })}
                      >
                        {c.label}
                        {active ? (sort!.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />) : <ArrowUpDown className="size-3 opacity-40" />}
                      </button>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-[13px] text-muted">{labels.noResults}</td>
              </tr>
            )}
            {shown.map((r) => (
              <tr key={r.id} className="group hover:bg-surface-2">
                {columns.map((c, i) => (
                  <td key={c.key} className={cn("border-b border-border px-4 align-middle text-fg", dense ? "h-10" : "h-12", c.className)}>
                    {i === 0 && r.href ? <Link href={r.href} className="font-medium text-fg hover:text-primary hover:underline">{r.cells[c.key]}</Link> : r.cells[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
