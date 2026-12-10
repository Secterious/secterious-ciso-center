import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPrefs } from "@/i18n";
import { getSession } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "כניסה" };

export default async function LoginPage() {
  const s = await getSession();
  if (s && (!s.mfaEnabled || s.mfaVerified)) redirect("/overview");
  const { t } = await getPrefs();
  return (
    <>
      <h1 className="text-2xl font-semibold text-fg">{t.auth.title}</h1>
      <p className="mt-1 mb-7 text-sm text-muted">{t.auth.subtitle}</p>
      <LoginForm labels={{ email: t.auth.email, password: t.auth.password, signIn: t.auth.signIn }} />
    </>
  );
}
