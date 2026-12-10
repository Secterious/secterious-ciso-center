import "server-only";
import { getDb, t } from "@/db";

export type AuditActor = { userId?: string | null; actorLabel?: string | null; ip?: string | null; userAgent?: string | null };

/** Append-only. The table rejects UPDATE/DELETE at the database level (migration 0001). */
export async function audit(actor: AuditActor, action: string, target?: { type: string; id: string } | null, metadata: Record<string, unknown> = {}) {
  const db = await getDb();
  await db.insert(t.auditLogs).values({
    actorUserId: actor.userId ?? null,
    actorLabel: actor.actorLabel ?? null,
    action,
    targetType: target?.type ?? null,
    targetId: target?.id ?? null,
    metadata,
    ip: actor.ip ?? null,
    userAgent: actor.userAgent ?? null,
  });
}
