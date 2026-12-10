import { describe, expect, it } from "vitest";
import { addDays, collator, fmtDate, fmtDateTime, fmtMoney, normalizeSearch, parseDMY, todayIL, weekStart } from "@/lib/format";

describe("dates (DD/MM/YYYY, Asia/Jerusalem)", () => {
  it("formats calendar dates without shifting them", () => {
    expect(fmtDate("2026-12-24")).toBe("24/12/2026");
    expect(fmtDate(null)).toBe("–");
  });
  it("converts timestamps to Israel time, across New Year and DST", () => {
    expect(fmtDate("2026-12-31T22:30:00Z")).toBe("01/01/2027"); // UTC+2 in winter
    expect(fmtDateTime("2026-07-01T21:15:00Z")).toBe("02/07/2026 00:15"); // UTC+3 in summer
  });
  it("todayIL uses the Israeli calendar day", () => {
    expect(todayIL(new Date("2026-12-09T22:30:00Z"))).toBe("2026-12-10");
  });
  it("work week starts on Sunday", () => {
    expect(weekStart("2026-12-10")).toBe("2026-12-06"); // Thursday
    expect(weekStart("2026-12-06")).toBe("2026-12-06"); // Sunday itself
    expect(weekStart("2026-12-12")).toBe("2026-12-06"); // Saturday
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("parses DD/MM/YYYY input and rejects impossible dates", () => {
    expect(parseDMY("24/12/2026")).toBe("2026-12-24");
    expect(parseDMY(" 1.2.2027 ")).toBe("2027-02-01");
    expect(parseDMY("29/02/2028")).toBe("2028-02-29");
    expect(parseDMY("31/02/2026")).toBeNull();
    expect(parseDMY("12/31/2026")).toBeNull(); // US order is not accepted
    expect(parseDMY("2026-12-24")).toBeNull();
  });
});

describe("money", () => {
  it("shows ₪, $ and € from integer minor units", () => {
    expect(fmtMoney(4_200_000, "ILS", "he")).toContain("₪");
    expect(fmtMoney(4_200_000, "ILS", "he")).toContain("42,000");
    expect(fmtMoney(150_000, "USD", "en")).toBe("$1,500");
    expect(fmtMoney(150_000, "EUR", "en")).toBe("€1,500");
    expect(fmtMoney(null, "ILS", "he")).toBe("–");
  });
});

describe("Hebrew search and sort", () => {
  it("folds final letters and strips niqqud", () => {
    expect(normalizeSearch("נמלים")).toBe(normalizeSearch("נמלימ"));
    expect(normalizeSearch("שָׁלוֹם")).toBe("שלומ");
    expect(normalizeSearch("ISO 27001")).toBe("iso 27001");
    expect(normalizeSearch("צה״ל")).toBe(normalizeSearch('צה"ל'));
  });
  it("a prefix search matches a word ending in a final letter", () => {
    expect(normalizeSearch("בנק גליל למשכנתאות").includes(normalizeSearch("גליל למשכ"))).toBe(true);
    expect(normalizeSearch("מרכז רפואי").includes(normalizeSearch("מרכ"))).toBe(true);
  });
  it("sorts by the Hebrew alphabet", () => {
    const names = ["קליקמרקט", "אופק", "נמלי הדרום", "בנק גליל", "טכנו-מים"];
    expect([...names].sort(collator("he").compare)).toEqual(["אופק", "בנק גליל", "טכנו-מים", "נמלי הדרום", "קליקמרקט"]);
  });
});
