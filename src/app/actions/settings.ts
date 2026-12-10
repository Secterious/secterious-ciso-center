"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, t } from "@/db";
import { actorAudit, requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { decrypt, encrypt, generateTotpSecret, verifyTotp } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import { str, type ActionState } from "@/lib/action";
import { getPrefs } from "@/i18n";

/** Step 1: create a pending TOTP secret (not active until a valid code is confirmed). */
export async function startMfaAction(_: ActionState, _fd: FormData): Promise<ActionState> {
  const a = await requireUser();
  if (a.mfaEnabled) return { ok: true };
  await (await getDb()).update(t.users).set({ mfaSecretEnc: encrypt(generateTotpSecret()) }).where(eq(t.users.id, a.id));
  revalidatePath("/settings");
  return { ok: true };
}

export async function confirmMfaAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await requireUser();
  const { t: d } = await getPrefs();
  if (!rateLimit(`mfa-setup:${a.id}`, 8, 5 * 60_000).ok) return { ok: false, error: d.auth.locked };
  const db = await getDb();
  const [u] = await db.select({ s: t.users.mfaSecretEnc }).from(t.users).where(eq(t.users.id, a.id));
  if (!u?.s || !verifyTotp(decrypt(u.s), str(fd, "code").replace(/\s/g, ""))) return { ok: false, error: d.auth.mfaInvalid };
  await db.update(t.users).set({ mfaEnabled: true }).where(eq(t.users.id, a.id));
  await db.update(t.sessions).set({ mfaVerified: true }).where(eq(t.sessions.id, a.sessionId));
  await audit(actorAudit(a), "user.mfa_enabled", { type: "user", id: a.id });
  revalidatePath("/settings");
  return { ok: true, message: d.common.saved };
}

/** Disabling requires a current code, so a hijacked session alone cannot turn MFA off. */
export async function disableMfaAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await requireUser();
  const { t: d } = await getPrefs();
  if (!rateLimit(`mfa-off:${a.id}`, 6, 5 * 60_000).ok) return { ok: false, error: d.auth.locked };
  const db = await getDb();
  const [u] = await db.select({ s: t.users.mfaSecretEnc }).from(t.users).where(eq(t.users.id, a.id));
  if (!u?.s || !verifyTotp(decrypt(u.s), str(fd, "code").replace(/\s/g, ""))) return { ok: false, error: d.auth.mfaInvalid };
  await db.update(t.users).set({ mfaEnabled: false, mfaSecretEnc: null }).where(eq(t.users.id, a.id));
  await audit(actorAudit(a), "user.mfa_disabled", { type: "user", id: a.id });
  revalidatePath("/settings");
  return { ok: true, message: d.common.saved };
}
