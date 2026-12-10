import "server-only";
import { cookies } from "next/headers";
import he, { type Dict } from "./he";
import en from "./en";
import type { Language } from "@/db/schema";

export type { Dict };
export const DICTS: Record<Language, Dict> = { he, en };
export type Theme = "light" | "dark" | "system";

/** Hebrew is the default for everyone; English only when the user switched. */
export async function getPrefs(): Promise<{ lang: Language; dir: "rtl" | "ltr"; theme: Theme; t: Dict; currency: "ILS" | "USD" | "EUR" }> {
  const jar = await cookies();
  const lang: Language = jar.get("cc_lang")?.value === "en" ? "en" : "he";
  const th = jar.get("cc_theme")?.value;
  const theme: Theme = th === "dark" || th === "system" ? th : "light";
  const c = jar.get("cc_currency")?.value;
  const currency = c === "USD" || c === "EUR" ? c : "ILS";
  return { lang, dir: lang === "he" ? "rtl" : "ltr", theme, t: DICTS[lang], currency };
}
