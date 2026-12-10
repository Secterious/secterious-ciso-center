"use server";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getDb, t } from "@/db";
import { getSession } from "@/lib/auth";

const YEAR = 60 * 60 * 24 * 365;
const opts = { path: "/", maxAge: YEAR, sameSite: "lax" as const, httpOnly: true, secure: process.env.NODE_ENV === "production" };

export async function setThemeAction(theme: string) {
  if (!["light", "dark", "system"].includes(theme)) return;
  (await cookies()).set("cc_theme", theme, opts);
  revalidatePath("/", "layout");
}

export async function setLangAction(lang: string) {
  if (lang !== "he" && lang !== "en") return;
  (await cookies()).set("cc_lang", lang, opts);
  const s = await getSession();
  if (s) await (await getDb()).update(t.users).set({ locale: lang }).where(eq(t.users.id, s.id));
  revalidatePath("/", "layout");
}

export async function setCurrencyAction(currency: string) {
  if (!["ILS", "USD", "EUR"].includes(currency)) return;
  (await cookies()).set("cc_currency", currency, opts);
  revalidatePath("/", "layout");
}

export async function setSidebarAction(collapsed: boolean) {
  (await cookies()).set("cc_sidebar", collapsed ? "1" : "0", opts);
}

export async function markAllReadAction() {
  const s = await getSession();
  if (!s) return;
  await (await getDb()).update(t.notifications).set({ readAt: new Date() }).where(eq(t.notifications.userId, s.id));
  revalidatePath("/", "layout");
}
