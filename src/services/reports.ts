import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { Dict } from "@/i18n/he";
import type { Actor } from "@/lib/auth";
import { DOMAINS, label, SERVICES } from "@/lib/catalog";
import { fmtDate, fmtDateTime, todayIL, type Lang } from "@/lib/format";
import { UserError } from "@/lib/errors";
import { listAssessments, listClients, listCompliance, listOpportunities, listRisks, listTasks, listTime, listUsers, riskBand, riskScore } from "./data";

export const REPORT_KINDS = ["clients", "tasks", "risks", "time", "assessments", "pipeline"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

/** Cell values: strings are text, numbers stay numeric in Excel. Money carries its currency. */
type Cell = string | number | null | { money: number; currency: "ILS" | "USD" | "EUR" } | { date: string | null };
export type Report = { title: string; columns: { label: string; width?: number; pct?: boolean }[]; rows: Cell[][]; totals?: Cell[] };

export async function buildReport(a: Actor, kind: ReportKind, d: Dict, lang: Lang): Promise<Report> {
  if (!a.permissions.has("report.export")) throw new UserError(d.common.forbidden);
  const users = await listUsers();
  const uname = (id: string | null) => (id ? users.find((u) => u.id === id)?.name ?? "" : "");
  const clients = await listClients(a, ["active", "paused", "prospect"]);
  const cname = (id: string) => clients.find((c) => c.id === id)?.name ?? "";
  const finance = a.permissions.has("finance.read");

  switch (kind) {
    case "clients": {
      const [tasks, comp] = await Promise.all([listTasks(a, { openOnly: true }), listCompliance(a)]);
      const active = clients.filter((c) => c.status !== "prospect");
      return {
        title: d.reports.clientsReport,
        columns: [{ label: d.fields.client, width: 28 }, { label: d.fields.sector, width: 20 }, { label: d.fields.status }, { label: d.fields.riskLevel }, { label: d.fields.lead, width: 18 }, { label: d.overview.openTasks }, { label: d.overview.avgCompliance, pct: true }, ...(finance ? [{ label: d.fields.contractValue, width: 18 }] : []), { label: d.fields.contractEnd }],
        rows: active.map((c) => {
          const co = comp.filter((x) => x.clientId === c.id);
          return [c.name, c.sector, d.enums.clientStatus[c.status], d.enums.riskLevel[c.riskLevel], uname(c.leadUserId), tasks.filter((x) => x.clientId === c.id).length, co.length ? Math.round(co.reduce((s, x) => s + x.score, 0) / co.length) / 100 : null, ...(finance ? [c.contractValue != null ? { money: c.contractValue, currency: c.currency } : null] : []), { date: c.contractEnd }];
        }),
      };
    }
    case "tasks": {
      const tasks = (await listTasks(a, { openOnly: true })).filter((x) => !x.parentId);
      return {
        title: d.reports.tasksReport,
        columns: [{ label: d.fields.task, width: 40 }, { label: d.fields.client, width: 24 }, { label: d.fields.domain, width: 24 }, { label: d.fields.assignee, width: 16 }, { label: d.fields.status }, { label: d.fields.priority }, { label: d.fields.dueDate }],
        rows: tasks.map((x) => [x.title, cname(x.clientId), label(DOMAINS, x.domainKey, lang), uname(x.assigneeId), d.enums.taskStatus[x.status], d.enums.priority[x.priority], { date: x.dueDate }]),
      };
    }
    case "risks": {
      const risks = (await listRisks(a)).filter((r) => r.status !== "closed");
      return {
        title: d.reports.risksReport,
        columns: [{ label: d.fields.title, width: 40 }, { label: d.fields.client, width: 24 }, { label: d.fields.domain, width: 22 }, { label: d.fields.likelihood }, { label: d.fields.impact }, { label: d.fields.score }, { label: d.fields.riskLevel }, { label: d.fields.status }, { label: d.fields.owner, width: 16 }, { label: d.fields.treatment, width: 34 }],
        rows: risks.map((r) => [r.title, cname(r.clientId), label(DOMAINS, r.domainKey, lang), r.likelihood, r.impact, riskScore(r), d.enums.riskLevel[riskBand(riskScore(r))], d.enums.riskStatus[r.status], uname(r.ownerUserId), r.treatment]),
      };
    }
    case "time": {
      const from = todayIL().slice(0, 8) + "01";
      const rows = await listTime(a, { from });
      const key = (e: (typeof rows)[number]) => `${e.userId}|${e.clientId}`;
      const agg = new Map<string, { userId: string; clientId: string; hours: number; billable: number; approved: number }>();
      for (const e of rows) {
        const g = agg.get(key(e)) ?? { userId: e.userId, clientId: e.clientId, hours: 0, billable: 0, approved: 0 };
        g.hours += e.hours;
        if (e.billable) g.billable += e.hours;
        if (e.status === "approved") g.approved += e.hours;
        agg.set(key(e), g);
      }
      const list = [...agg.values()].sort((x, y) => uname(x.userId).localeCompare(uname(y.userId), "he"));
      return {
        title: `${d.reports.timeReport} · ${fmtDate(from).slice(3)}`,
        columns: [{ label: d.time.employee, width: 18 }, { label: d.fields.client, width: 26 }, { label: d.fields.hours }, { label: d.fields.billable }, { label: d.enums.timeStatus.approved }],
        rows: list.map((g) => [uname(g.userId), cname(g.clientId), g.hours, g.billable, g.approved]),
        totals: [d.common.total, "", list.reduce((s, g) => s + g.hours, 0), list.reduce((s, g) => s + g.billable, 0), list.reduce((s, g) => s + g.approved, 0)],
      };
    }
    case "assessments": {
      const rows = await listAssessments(a);
      return {
        title: d.reports.assessmentsReport,
        columns: [{ label: d.fields.title, width: 34 }, { label: d.fields.client, width: 24 }, { label: d.fields.type, width: 20 }, { label: d.fields.status }, { label: d.fields.lead, width: 16 }, { label: d.fields.startDate }, { label: d.fields.critical }, { label: d.fields.high }, { label: d.fields.medium }, { label: d.fields.low }, ...(finance ? [{ label: d.fields.price, width: 16 }] : [])],
        rows: rows.map((x) => [x.title, cname(x.clientId), d.enums.assessmentType[x.type], d.enums.assessmentStatus[x.status], uname(x.leadUserId), { date: x.startDate }, x.critical, x.high, x.medium, x.low, ...(finance ? [x.price != null ? { money: x.price, currency: x.currency } : null] : [])]),
      };
    }
    case "pipeline": {
      if (!finance) throw new UserError(d.common.forbidden);
      const opps = await listOpportunities(a);
      return {
        title: d.reports.pipelineReport,
        columns: [{ label: d.fields.title, width: 36 }, { label: d.fields.client, width: 24 }, { label: d.fields.service, width: 22 }, { label: d.fields.stage }, { label: d.fields.value, width: 16 }, { label: d.fields.probability, pct: true }, { label: d.opportunities.weighted, width: 16 }, { label: d.fields.expectedClose }, { label: d.fields.owner, width: 16 }],
        rows: opps.map((o) => [o.title, cname(o.clientId), label(SERVICES, o.service, lang), d.enums.oppStage[o.stage], { money: o.value, currency: o.currency }, o.probability / 100, { money: Math.round((o.value * o.probability) / 100), currency: o.currency }, { date: o.expectedClose }, uname(o.ownerUserId)]),
      };
    }
  }
}

/* ---------------------------------------------------------------- Excel */

/**
 * Excel export: the sheet itself is right-to-left in Hebrew (sheetView.rightToLeft), so
 * column A sits on the right exactly like the screen. Strings are written as strings (never
 * formulas), numbers and dates keep native types, money uses a currency number format.
 */
export async function toXlsx(r: Report, d: Dict, lang: Lang, actorName: string): Promise<Buffer> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "SECTERIOUS CISO Command Center";
  wb.created = new Date();
  const ws = wb.addWorksheet(r.title.slice(0, 31).replace(/[\\/?*[\]:]/g, " "), {
    views: [{ rightToLeft: lang === "he", state: "frozen", ySplit: 4 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  const font = { name: "Arial", size: 11 };
  const n = r.columns.length;
  ws.mergeCells(1, 1, 1, n);
  ws.getCell(1, 1).value = `SECTERIOUS | CISO COMMAND CENTER · ${r.title}`;
  ws.getCell(1, 1).font = { ...font, size: 14, bold: true, color: { argb: "FF0B1220" } };
  ws.getCell(1, 1).alignment = { horizontal: lang === "he" ? "right" : "left", readingOrder: lang === "he" ? "rtl" : "ltr" };
  ws.mergeCells(2, 1, 2, n);
  ws.getCell(2, 1).value = `${d.reports.generatedAt}: ${fmtDateTime(new Date())} · ${d.reports.generatedBy}: ${actorName} · ${d.reports.confidential}`;
  ws.getCell(2, 1).font = { ...font, size: 9, color: { argb: "FF556074" } };
  ws.getCell(2, 1).alignment = { horizontal: lang === "he" ? "right" : "left", readingOrder: lang === "he" ? "rtl" : "ltr" };
  const header = ws.getRow(4);
  r.columns.forEach((c, i) => {
    const cell = header.getCell(i + 1);
    cell.value = c.label;
    cell.font = { ...font, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D4ED8" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true, readingOrder: lang === "he" ? "rtl" : "ltr" };
    ws.getColumn(i + 1).width = c.width ?? 13;
  });
  header.height = 22;
  const sym = { ILS: "₪", USD: "$", EUR: "€" };
  const write = (rowIdx: number, cells: Cell[], bold = false) => {
    const row = ws.getRow(rowIdx);
    cells.forEach((v, i) => {
      const cell = row.getCell(i + 1);
      cell.font = { ...font, bold };
      cell.alignment = { vertical: "top", wrapText: true, horizontal: lang === "he" ? "right" : "left", readingOrder: lang === "he" ? "rtl" : "ltr" };
      if (v == null) return;
      if (typeof v === "object" && "money" in v) {
        cell.value = v.money / 100;
        cell.numFmt = `"${sym[v.currency]}" #,##0`;
      } else if (typeof v === "object" && "date" in v) {
        if (v.date) {
          const [y, m, dd] = v.date.split("-").map(Number);
          cell.value = new Date(Date.UTC(y, m - 1, dd));
          cell.numFmt = "dd/mm/yyyy";
        }
      } else if (typeof v === "number") {
        cell.value = v;
        if (r.columns[i].pct) cell.numFmt = "0%";
      } else {
        cell.value = String(v);
      }
    });
  };
  r.rows.forEach((cells, i) => write(5 + i, cells));
  if (r.totals) write(5 + r.rows.length, r.totals, true);
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + r.rows.length, column: n } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/* ------------------------------------------------------------------ PDF */

const BROWSERS = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
].filter(Boolean) as string[];

function fontFace(weight: number) {
  const dir = path.join(process.cwd(), "node_modules", "@fontsource", "heebo", "files");
  return ["hebrew", "latin"]
    .map((sub) => {
      const f = path.join(dir, `heebo-${sub}-${weight}-normal.woff2`);
      if (!fs.existsSync(f)) return "";
      const range = sub === "hebrew" ? "U+0307-0308, U+0590-05FF, U+200C-2010, U+20AA, U+25CC, U+FB1D-FB4F" : "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";
      return `@font-face{font-family:Heebo;font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(f).toString("base64")}) format("woff2");unicode-range:${range};}`;
    })
    .join("");
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function cellText(v: Cell, lang: Lang, pct = false): { html: string; num: boolean } {
  if (v == null) return { html: "–", num: false };
  if (typeof v === "object" && "money" in v) return { html: `<bdi>${esc(new Intl.NumberFormat(lang === "he" ? "he-IL" : "en-US", { style: "currency", currency: v.currency, maximumFractionDigits: 0 }).format(v.money / 100))}</bdi>`, num: true };
  if (typeof v === "object" && "date" in v) return { html: `<bdi>${fmtDate(v.date)}</bdi>`, num: true };
  if (typeof v === "number") return { html: `<bdi>${pct ? Math.round(v * 100) + "%" : new Intl.NumberFormat(lang === "he" ? "he-IL" : "en-US", { maximumFractionDigits: 2 }).format(v)}</bdi>`, num: true };
  return { html: esc(v), num: false };
}

export function reportHtml(r: Report, d: Dict, lang: Lang, actorName: string) {
  const dir = lang === "he" ? "rtl" : "ltr";
  return `<!DOCTYPE html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><title>${esc(r.title)}</title><style>
${fontFace(400)}${fontFace(700)}
@page{size:A4 landscape;margin:14mm 12mm 16mm}
*{box-sizing:border-box}
body{font-family:Heebo,Arial,sans-serif;color:#0e1525;font-size:9.5pt;margin:0}
header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #1d4ed8;padding-bottom:8px;margin-bottom:12px}
.brand{font-size:8pt;letter-spacing:.14em;font-weight:700;color:#1d4ed8;direction:ltr;unicode-bidi:isolate}
h1{font-size:16pt;margin:4px 0 0}
.meta{font-size:8pt;color:#556074;text-align:end;line-height:1.5}
table{width:100%;border-collapse:collapse}
th{background:#0b1220;color:#fff;font-weight:700;text-align:start;padding:6px 7px;font-size:8.5pt}
td{padding:5px 7px;border-bottom:1px solid #e3e6ec;vertical-align:top;text-align:start;unicode-bidi:plaintext}
td.num{white-space:nowrap;font-variant-numeric:tabular-nums}
tr:nth-child(even) td{background:#f6f7f9}
tr.total td{font-weight:700;background:#e8efff;border-top:2px solid #1d4ed8}
thead{display:table-header-group}
tr{page-break-inside:avoid}
.conf{margin-top:10px;font-size:7.5pt;color:#8a93a3}
</style></head><body>
<header><div><div class="brand">SECTERIOUS | CISO COMMAND CENTER</div><h1>${esc(r.title)}</h1></div>
<div class="meta">${esc(d.reports.generatedAt)}: <bdi>${fmtDateTime(new Date())}</bdi><br>${esc(d.reports.generatedBy)}: ${esc(actorName)}<br>${r.rows.length} ${esc(d.common.results)}</div></header>
<table><thead><tr>${r.columns.map((c) => `<th>${esc(c.label)}</th>`).join("")}</tr></thead><tbody>
${r.rows.map((row) => `<tr>${row.map((v, i) => { const c = cellText(v, lang, r.columns[i]?.pct); return `<td${c.num ? ' class="num"' : ""}>${c.html}</td>`; }).join("")}</tr>`).join("\n")}
${r.totals ? `<tr class="total">${r.totals.map((v) => { const c = cellText(v, lang); return `<td${c.num ? ' class="num"' : ""}>${c.html}</td>`; }).join("")}</tr>` : ""}
</tbody></table>
<div class="conf">${esc(d.reports.confidential)}</div>
</body></html>`;
}

/** Headless Chromium, fully offline (JS off, all non-data: requests aborted). */
export async function toPdf(html: string, lang: Lang): Promise<Buffer> {
  const executablePath = BROWSERS.find((p) => fs.existsSync(p));
  if (!executablePath) throw new UserError("PDF export needs Chrome or Edge on the server. Set CHROME_PATH.");
  const puppeteer = await import("puppeteer-core");
  const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-first-run", "--disable-extensions", "--disable-gpu"] });
  try {
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on("request", (q) => (q.url().startsWith("data:") || q.url() === "about:blank" ? q.continue() : q.abort()));
    await page.setContent(html, { waitUntil: "load", timeout: 20_000 });
    const footer = `<div style="font-family:Arial;font-size:7pt;color:#8a93a3;width:100%;padding:0 12mm;direction:${lang === "he" ? "rtl" : "ltr"};text-align:center"><span class="pageNumber"></span> / <span class="totalPages"></span></div>`;
    return Buffer.from(await page.pdf({ printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: "<span></span>", footerTemplate: footer, timeout: 30_000 }));
  } finally {
    await browser.close();
  }
}
