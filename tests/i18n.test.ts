import { describe, expect, it } from "vitest";
import he from "@/i18n/he";
import en from "@/i18n/en";
import { NAV } from "@/components/shell/nav";

function leaves(o: unknown, prefix = ""): Record<string, unknown> {
  if (typeof o !== "object" || o === null || Array.isArray(o)) return { [prefix]: o };
  return Object.assign({}, ...Object.entries(o).map(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k)));
}

describe("dictionaries", () => {
  const h = leaves(he), e = leaves(en);
  it("Hebrew and English have exactly the same keys", () => {
    expect(Object.keys(e).sort()).toEqual(Object.keys(h).sort());
  });
  it("no string is empty", () => {
    for (const [k, v] of Object.entries({ ...h })) if (typeof v === "string") expect(v.trim(), k).not.toBe("");
  });
  it("Hebrew is RTL and the primary language", () => {
    expect(he.meta.dir).toBe("rtl");
    expect(en.meta.dir).toBe("ltr");
  });
  it("no em dashes in any UI copy", () => {
    for (const [k, v] of Object.entries({ ...h, ...e })) if (typeof v === "string") expect(v.includes("—"), k).toBe(false);
  });
});

describe("menu", () => {
  it("has the 16 specified items in order", () => {
    const labels = NAV.flatMap((g) => g.items).map((i) => he.nav[i.key]);
    expect(labels).toEqual([
      "סקירה ניהולית", "עץ ניהול CISO", "סביבת העבודה שלי", "לקוחות פעילים", "לקוחות פוטנציאליים",
      "משימות ותוכניות עבודה", "מערכות הגנה", "ניהול סיכונים ורגולציה", "סקרי סיכונים ומבדקי חדירה",
      "דיווח שעות עבודה", "ניהול עומסים ומשאבים", "הזדמנויות עסקיות", "דוחות", "התראות",
      "ניהול עובדים והרשאות", "הגדרות",
    ]);
  });
});
