import { eq } from "drizzle-orm";
import QRCode from "qrcode";
import { changePasswordAction } from "@/app/actions/crud";
import { confirmMfaAction, disableMfaAction, startMfaAction } from "@/app/actions/settings";
import { LangSwitch } from "@/components/shell/lang-switch";
import { CurrencySwitch } from "@/components/shell/currency-switch";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/form";
import { Submit } from "@/components/ui/submit";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui/surface";
import { getDb, t } from "@/db";
import { decrypt, totpUri } from "@/lib/crypto";
import { fmtDate, todayIL } from "@/lib/format";
import { pageContext } from "@/lib/page-context";

export const metadata = { title: "הגדרות" };

export default async function SettingsPage() {
  const { actor, t: d, lang, currency } = await pageContext();
  const db = await getDb();
  const [u] = await db.select({ s: t.users.mfaSecretEnc, on: t.users.mfaEnabled }).from(t.users).where(eq(t.users.id, actor.id));
  const pending = !u.on && u.s ? decrypt(u.s) : null;
  const qr = pending ? await QRCode.toDataURL(totpUri(pending, actor.email), { margin: 1, width: 180 }) : null;
  const row = "grid grid-cols-1 items-center gap-2 border-b border-border px-5 py-3.5 last:border-0 sm:grid-cols-[220px_minmax(0,1fr)]";
  return (
    <>
      <PageHeader title={d.settings.title} description={d.settings.subtitle} />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title={d.settings.personal} />
          <div className={row}><span className="text-[13px] text-muted">{d.settings.language}</span><LangSwitch lang={lang} className="justify-self-start" /></div>
          <div className={row}><span className="text-[13px] text-muted">{d.settings.defaultCurrency}</span><CurrencySwitch value={currency} /></div>
          <div className={row}><span className="text-[13px] text-muted">{d.settings.timezone}</span><span className="text-[13px]">{d.settings.timezoneValue}</span></div>
          <div className={row}><span className="text-[13px] text-muted">{d.settings.dateFormat}</span><span className="text-[13px]"><bdi>DD/MM/YYYY</bdi> · <bdi className="tabular">{fmtDate(todayIL())}</bdi></span></div>
          <div className={row}><span className="text-[13px] text-muted">{d.fields.role}</span><span className="text-[13px]">{d.roles[actor.role]}</span></div>
        </Card>
        <Card>
          <CardHeader title={d.settings.security} />
          <div className="px-5 py-4">
            <div className="mb-3 flex items-center gap-2">
              <Badge tone={u.on ? "success" : "warning"} dot>{u.on ? d.settings.mfaOn : d.settings.mfaOff}</Badge>
            </div>
            {!u.on && !pending && (
              <ActionForm action={startMfaAction}><Submit variant="secondary">{d.settings.mfaEnable}</Submit></ActionForm>
            )}
            {pending && qr && (
              <div className="flex flex-wrap items-start gap-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt="MFA QR" width={180} height={180} className="rounded-md border border-border bg-white" />
                <ActionForm action={confirmMfaAction} className="flex max-w-xs flex-col gap-3">
                  <p className="text-[13px] text-muted">{d.settings.mfaScan}</p>
                  <bdi className="font-mono text-xs break-all text-faint">{pending}</bdi>
                  <Field label={d.auth.mfaCode}><Input name="code" inputMode="numeric" required dir="ltr" className="tabular tracking-[0.2em]" /></Field>
                  <Submit>{d.auth.verify}</Submit>
                </ActionForm>
              </div>
            )}
            {u.on && (
              <ActionForm action={disableMfaAction} className="flex max-w-xs flex-col gap-3">
                <Field label={d.auth.mfaCode}><Input name="code" inputMode="numeric" required dir="ltr" className="tabular tracking-[0.2em]" /></Field>
                <Submit variant="danger">{d.settings.mfaDisable}</Submit>
              </ActionForm>
            )}
          </div>
          <div className="border-t border-border px-5 py-4">
            <h3 className="mb-3 text-[13px] font-semibold">{d.settings.changePassword}</h3>
            <ActionForm action={changePasswordAction} className="flex max-w-sm flex-col gap-3" reset>
              <Field label={d.settings.currentPassword}><Input name="current" type="password" autoComplete="current-password" required dir="ltr" /></Field>
              <Field label={d.settings.newPassword} hint={d.users.passwordRule}><Input name="next" type="password" autoComplete="new-password" minLength={12} required dir="ltr" /></Field>
              <Submit>{d.common.save}</Submit>
            </ActionForm>
          </div>
        </Card>
      </div>
    </>
  );
}
