"use client";
import { useTransition } from "react";
import { Languages } from "lucide-react";
import { setLangAction } from "@/app/actions/prefs";
import { cn } from "@/components/ui/cn";

/** Hebrew/English switch. Switching also flips layout direction (rtl/ltr) on the next render. */
export function LangSwitch({ lang, className }: { lang: "he" | "en"; className?: string }) {
  const [pending, start] = useTransition();
  return (
    <div role="group" aria-label="Language / שפה" className={cn("inline-flex h-8 items-center gap-0.5 rounded-md border border-border bg-surface p-0.5 text-[12px] shadow-sm", pending && "opacity-60", className)}>
      <Languages className="mx-1 size-3.5 text-faint" aria-hidden />
      {(["he", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={lang === l}
          onClick={() => lang !== l && start(() => setLangAction(l))}
          className={cn("h-6 rounded px-2 font-medium transition-colors", lang === l ? "bg-primary text-primary-fg" : "text-muted hover:bg-bg-subtle hover:text-fg")}
        >
          {l === "he" ? "עברית" : "English"}
        </button>
      ))}
    </div>
  );
}
