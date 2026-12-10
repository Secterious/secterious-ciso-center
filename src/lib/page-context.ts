import "server-only";
import { cache } from "react";
import { requireUser } from "./auth";
import { getPrefs } from "@/i18n";

/** Per-request bundle used by every authenticated page. */
export const pageContext = cache(async () => {
  const actor = await requireUser();
  const prefs = await getPrefs();
  return { actor, ...prefs };
});
