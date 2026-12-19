import { fmtDate } from "@/lib/format";
import { cn } from "./cn";

/**
 * Israeli date entry: DD/MM/YYYY text field (native date pickers vary by OS locale).
 * The server parses it with parseDMY and rejects anything invalid.
 */
export function DateInput({ name, defaultValue, required, id, className }: { name: string; defaultValue?: string | null; required?: boolean; id?: string; className?: string }) {
  return (
    <input
      id={id ?? name}
      name={name}
      required={required}
      defaultValue={defaultValue ? fmtDate(defaultValue) : ""}
      placeholder="DD/MM/YYYY"
      inputMode="numeric"
      pattern="\d{1,2}[.\/\-]\d{1,2}[.\/\-]\d{4}"
      dir="ltr"
      className={cn(
        "tabular h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-end text-sm text-fg shadow-sm placeholder:text-faint focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-[var(--ring)] rtl:text-end ltr:text-start",
        className,
      )}
    />
  );
}
