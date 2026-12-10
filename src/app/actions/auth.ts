"use server";
import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, t } from "@/db";
import { audit } from "@/lib/audit";
import { createSession, destroySession, getSession, requestMeta } from "@/lib/auth";
import { decrypt, DUMMY_HASH, verifyPassword, verifyTotp } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import { str, type ActionState } from "@/lib/action";
import { getPrefs } from "@/i18n";

const LOCK_AFTER = 8;
const LOCK_MS = 15 * 60 * 1000;

export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { t: d } = await getPrefs();
  const email = str(fd, "email").toLowerCase().slice(0, 254);
  const password = (typeof fd.get("password") === "string" ? (fd.get("password") as string) : "").slice(0, 1024);
  const meta = await requestMeta();
  if (!rateLimit(`login:ip:${meta.ip}`, 30, 15 * 60_000).ok || !rateLimit(`login:acct:${email}`, 10, 15 * 60_000).ok) return { ok: false, error: d.auth.locked };
  const db = await getDb();
  const [user] = await db.select().from(t.users).where(eq(t.users.email, email)).limit(1);
  const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || user.status !== "active") {
    await audit({ actorLabel: email || "(empty)", ...meta }, "auth.login_failed", null, { reason: "unknown_or_disabled" });
    return { ok: false, error: d.auth.invalid };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await audit({ userId: user.id, actorLabel: email, ...meta }, "auth.login_blocked", null, { reason: "locked" });
    return { ok: false, error: d.auth.locked };
  }
  if (!valid) {
    const failed = user.failedLogins + 1;
    await db.update(t.users).set({ failedLogins: failed, lockedUntil: failed >= LOCK_AFTER ? new Date(Date.now() + LOCK_MS) : null }).where(eq(t.users.id, user.id));
    await audit({ userId: user.id, actorLabel: email, ...meta }, "auth.login_failed", null, { reason: "bad_password", attempts: failed });
    return { ok: false, error: failed >= LOCK_AFTER ? d.auth.locked : d.auth.invalid };
  }
  await db.update(t.users).set({ failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() }).where(eq(t.users.id, user.id));
  await destroySession();
  await createSession(user.id, false);
  await audit({ userId: user.id, actorLabel: email, ...meta }, user.mfaEnabled ? "auth.password_ok_mfa_pending" : "auth.login");
  redirect(user.mfaEnabled ? "/login/mfa" : "/overview");
}

export async function mfaAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { t: d } = await getPrefs();
  const s = await getSession();
  if (!s) redirect("/login");
  if (!rateLimit(`mfa:${s.id}`, 6, 5 * 60_000).ok) return { ok: false, error: d.auth.locked };
  const db = await getDb();
  const [u] = await db.select({ secret: t.users.mfaSecretEnc }).from(t.users).where(eq(t.users.id, s.id)).limit(1);
  const code = str(fd, "code").replace(/\s/g, "");
  if (!u?.secret || !verifyTotp(decrypt(u.secret), code)) {
    await audit({ userId: s.id, actorLabel: s.email, ip: s.ip, userAgent: s.userAgent }, "auth.mfa_failed");
    return { ok: false, error: d.auth.mfaInvalid };
  }
  await db.update(t.sessions).set({ mfaVerified: true, lastSeenAt: sql`now()` }).where(eq(t.sessions.id, s.sessionId));
  await audit({ userId: s.id, actorLabel: s.email, ip: s.ip, userAgent: s.userAgent }, "auth.login", null, { mfa: true });
  redirect("/overview");
}

export async function logoutAction() {
  const s = await getSession();
  if (s) await audit({ userId: s.id, actorLabel: s.email, ip: s.ip, userAgent: s.userAgent }, "auth.logout");
  await destroySession();
  redirect("/login");
}
