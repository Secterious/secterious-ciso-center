import { redirect } from "next/navigation";
import { getPrefs } from "@/i18n";
import { getSession } from "@/lib/auth";
import { MfaForm } from "./mfa-form";

export default async function MfaPage() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!s.mfaEnabled || s.mfaVerified) redirect("/overview");
  const { t } = await getPrefs();
  return (
    <>
      <h1 className="text-2xl font-semibold text-fg">{t.auth.mfaTitle}</h1>
      <p className="mt-1 mb-7 text-sm text-muted">{t.auth.mfaBody}</p>
      <MfaForm labels={{ code: t.auth.mfaCode, verify: t.auth.verify }} />
    </>
  );
}
