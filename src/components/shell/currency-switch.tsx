"use client";
import { useTransition } from "react";
import { setCurrencyAction } from "@/app/actions/prefs";
import { cn } from "@/components/ui/cn";

const LIST = [["ILS", "₪"], ["USD", "$"], ["EUR", "€"]] as const;

export function CurrencySwitch({ value }: { value: string }) {
  const [pending, start] = useTransition();
  return (
    <div role="group" className={cn("inline-flex h-8 items-center gap-0.5 justify-self-start rounded-md border border-border bg-surface p-0.5 text-[12px]", pending && "opacity-60")}>
      {LIST.map(([c, s]) => (
        <button key={c} type="button" aria-pressed={value === c} onClick={() => start(() => setCurrencyAction(c))} className={cn("h-6 rounded px-2.5 font-medium", value === c ? "bg-primary text-primary-fg" : "text-muted hover:bg-bg-subtle")}>
          <bdi>{s} {c}</bdi>
        </button>
      ))}
    </div>
  );
}
