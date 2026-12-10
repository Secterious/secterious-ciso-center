/**
 * Locale formatting. Shared by server and client components (no server-only import).
 * - Dates: always DD/MM/YYYY, Asia/Jerusalem, in both languages
 * - Money: integer minor units + ISO currency (ILS, USD, EUR)
 */
export const TZ = "Asia/Jerusalem";
export type Lang = "he" | "en";
export type Cur = "ILS" | "USD" | "EUR";
export const CURRENCIES: Cur[] = ["ILS", "USD", "EUR"];
export const CURRENCY_SYMBOL: Record<Cur, string> = { ILS: "₪", USD: "$", EUR: "€" };

const dmy = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" });
const hm = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });

/** Accepts Date, ISO timestamp or a YYYY-MM-DD calendar date. Calendar dates are not shifted. */
export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return "–";
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, m, day] = d.split("-");
    return `${day}/${m}/${y}`;
  }
  const date = typeof d === "string" ? new Date(d) : d;
  return dmy.format(date);
}

export function fmtDateTime(d: Date | string | null | undefined): string {
  if (!d) return "–";
  const date = typeof d === "string" ? new Date(d) : d;
  return `${dmy.format(date)} ${hm.format(date)}`;
}

/** Today's calendar date in Israel as YYYY-MM-DD. */
export function todayIL(now = new Date()): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

export function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Sunday-based Israeli work week start for a YYYY-MM-DD date. */
export function weekStart(iso: string): string {
  const d = new Date(iso + "T12:00:00Z");
  return addDays(iso, -d.getUTCDay());
}

/** Parses DD/MM/YYYY (also D/M/YYYY, dots or dashes) into YYYY-MM-DD, or null. */
export function parseDMY(input: string): string | null {
  const m = input.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const [, d, mo, y] = m;
  const iso = `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const check = new Date(iso + "T12:00:00Z");
  if (Number.isNaN(check.getTime()) || check.getUTCDate() !== Number(d) || check.getUTCMonth() + 1 !== Number(mo)) return null;
  return iso;
}

export function fmtNum(n: number, lang: Lang, digits = 0) {
  return new Intl.NumberFormat(lang === "he" ? "he-IL" : "en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(n);
}

export function fmtMoney(minor: number | null | undefined, currency: Cur, lang: Lang) {
  if (minor == null) return "–";
  return new Intl.NumberFormat(lang === "he" ? "he-IL" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(minor / 100);
}

export function fmtPct(n: number, lang: Lang) {
  return new Intl.NumberFormat(lang === "he" ? "he-IL" : "en-US", { style: "percent", maximumFractionDigits: 0 }).format(n);
}

/**
 * Hebrew-aware search normalization: strips niqqud and cantillation, folds final letters
 * (ך→כ, ם→מ, ן→נ, ף→פ, ץ→צ) and geresh variants, lowercases Latin text.
 */
export function normalizeSearch(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[֑-ׇ]/g, "")
    .replace(/[ךםןףץ]/g, (c) => ({ ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" })[c] as string)
    .replace(/[׳'`´]/g, "'")
    .replace(/[״"]/g, '"')
    .toLowerCase()
    .trim();
}

export function collator(lang: Lang) {
  return new Intl.Collator(lang === "he" ? "he" : "en", { numeric: true, sensitivity: "base" });
}
