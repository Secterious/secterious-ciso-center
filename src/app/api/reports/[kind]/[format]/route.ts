import { NextResponse } from "next/server";
import { getPrefs } from "@/i18n";
import { actorAudit, getSession } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { UserError } from "@/lib/errors";
import { todayIL } from "@/lib/format";
import { rateLimit } from "@/lib/rate-limit";
import { buildReport, REPORT_KINDS, reportHtml, toPdf, toXlsx, type ReportKind } from "@/services/reports";

export async function GET(req: Request, { params }: { params: Promise<{ kind: string; format: string }> }) {
  const { kind, format } = await params;
  const s = await getSession();
  if (!s || (s.mfaEnabled && !s.mfaVerified)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!REPORT_KINDS.includes(kind as ReportKind) || !["pdf", "xlsx"].includes(format)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!rateLimit(`export:${s.id}`, 20, 60_000).ok) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const { t: d, lang } = await getPrefs();
  try {
    const report = await buildReport(s, kind as ReportKind, d, lang);
    const body = format === "xlsx" ? await toXlsx(report, d, lang, s.name) : await toPdf(reportHtml(report, d, lang, s.name), lang);
    await audit(actorAudit(s), "report.exported", null, { kind, format, rows: report.rows.length });
    const name = `secterious-${kind}-${todayIL()}.${format}`;
    const utf8 = encodeURIComponent(`${report.title} ${todayIL()}.${format}`);
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Content-Type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/pdf",
        "Content-Disposition": `${format === "pdf" && new URL(req.url).searchParams.get("view") === "1" ? "inline" : "attachment"}; filename="${name}"; filename*=UTF-8''${utf8}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof UserError) return NextResponse.json({ error: e.message }, { status: 403 });
    console.error("[export]", e);
    return NextResponse.json({ error: d.common.genericError }, { status: 500 });
  }
}
