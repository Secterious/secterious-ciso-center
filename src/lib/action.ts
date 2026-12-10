import "server-only";
import { ZodError } from "zod";
import { UserError } from "./errors";
import { ForbiddenError } from "./rbac";

export type ActionState = { ok?: boolean; error?: string; message?: string; data?: unknown } | null;

/** Uniform error handling for server actions. Messages are localized by the caller's dictionary. */
export async function run(fn: () => Promise<ActionState | void>, msgs: { forbidden: string; generic: string; invalid: string }): Promise<ActionState> {
  try {
    const r = await fn();
    return r ?? { ok: true };
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e && typeof (e as { digest: unknown }).digest === "string" && (e as { digest: string }).digest.startsWith("NEXT_")) throw e;
    if (e instanceof UserError) return { ok: false, error: e.message };
    if (e instanceof ZodError) return { ok: false, error: msgs.invalid };
    if (e instanceof ForbiddenError) return { ok: false, error: msgs.forbidden };
    console.error("[action]", e);
    return { ok: false, error: msgs.generic };
  }
}

export function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}
export function num(fd: FormData, key: string): number | null {
  const v = str(fd, key);
  if (!v) return null;
  const n = Number(v.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}
export function opt(fd: FormData, key: string): string | null {
  return str(fd, key) || null;
}
