import "server-only";
import type { Dict } from "@/i18n/he";

/** Labels every DataTable needs. */
export function tableLabels(d: Dict) {
  return { search: d.common.search, all: d.common.all, noResults: d.common.noResults, results: d.common.results, sortAsc: d.common.sortAsc, sortDesc: d.common.sortDesc };
}

export function enumOptions(map: Record<string, string>) {
  return Object.entries(map).map(([value, label]) => ({ value, label }));
}
