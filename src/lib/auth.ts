import "server-only";
import { and, eq, gt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb, t } from "@/db";
import type { Role } from "@/db/schema";
import { randomToken, sha256 } from "./crypto";
import { ForbiddenError, permissionsFor, type Permission } from "./rbac";

export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-cc_session" : "cc_session";
const IDLE_MS = 30 * 60 * 1000;
const ABSOLUTE_MS = 12 * 60 * 60 * 1000;

export async function requestMeta() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "local";
  return { ip, userAgent: (h.get("user-agent") ?? "").slice(0, 300) };
}

export async function createSession(userId: string, mfaVerified: boolean) {
  const db = await getDb();
  const token = randomToken();
  const meta = await requestMeta();
  await db.insert(t.sessions).values({ id: sha256(token), userId, mfaVerified, ip: meta.ip, userAgent: meta.userAgent, expiresAt: new Date(Date.now() + ABSOLUTE_MS) });
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: ABSOLUTE_MS / 1000 });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(t.sessions).where(eq(t.sessions.id, sha256(token)));
  }
  jar.delete(SESSION_COOKIE);
}

export type Actor = {
  sessionId: string;
  id: string;
  email: string;
  name: string;
  role: Role;
  mfaEnabled: boolean;
  mfaVerified: boolean;
  permissions: Set<Permission>;
  ip: string;
  userAgent: string;
};

export const getSession = cache(async (): Promise<Actor | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const db = await getDb();
  const sid = sha256(token);
  const now = new Date();
  const [row] = await db
    .select({ s: t.sessions, u: t.users })
    .from(t.sessions)
    .innerJoin(t.users, eq(t.users.id, t.sessions.userId))
    .where(and(eq(t.sessions.id, sid), gt(t.sessions.expiresAt, now)))
    .limit(1);
  if (!row || row.u.status !== "active") return null;
  if (now.getTime() - row.s.lastSeenAt.getTime() > IDLE_MS) {
    await db.delete(t.sessions).where(eq(t.sessions.id, sid));
    return null;
  }
  if (now.getTime() - row.s.lastSeenAt.getTime() > 60_000) await db.update(t.sessions).set({ lastSeenAt: now }).where(eq(t.sessions.id, sid));
  const meta = await requestMeta();
  return {
    sessionId: sid,
    id: row.u.id,
    email: row.u.email,
    name: row.u.name,
    role: row.u.role,
    mfaEnabled: row.u.mfaEnabled,
    mfaVerified: row.s.mfaVerified,
    permissions: permissionsFor(row.u.role),
    ...meta,
  };
});

/** Fully authenticated actor (password and, when enrolled, TOTP). */
export async function requireUser(): Promise<Actor> {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.mfaEnabled && !s.mfaVerified) redirect("/login/mfa");
  return s;
}

export function can(a: { permissions: Set<Permission> }, p: Permission) {
  return a.permissions.has(p);
}

export function requirePermission(a: { permissions: Set<Permission> }, p: Permission) {
  if (!a.permissions.has(p)) throw new ForbiddenError(p);
}

/**
 * Client ids this actor may see. null means "all clients" (role grants client.all).
 * Every service that reads client-owned rows filters through this.
 */
export async function visibleClientIds(a: Actor): Promise<string[] | null> {
  if (a.permissions.has("client.all")) return null;
  const db = await getDb();
  const rows = await db.select({ id: t.clientMembers.clientId }).from(t.clientMembers).where(eq(t.clientMembers.userId, a.id));
  const led = await db.select({ id: t.clients.id }).from(t.clients).where(eq(t.clients.leadUserId, a.id));
  return [...new Set([...rows.map((r) => r.id), ...led.map((r) => r.id)])];
}

export async function assertClientAccess(a: Actor, clientId: string) {
  const ids = await visibleClientIds(a);
  if (ids && !ids.includes(clientId)) throw new ForbiddenError("client.read");
}

export function actorAudit(a: Actor) {
  return { userId: a.id, actorLabel: a.email, ip: a.ip, userAgent: a.userAgent };
}
