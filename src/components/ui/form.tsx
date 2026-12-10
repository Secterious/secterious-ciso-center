import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

const control =
  "w-full rounded-md border border-border-strong bg-surface px-3 text-sm text-fg shadow-sm placeholder:text-faint transition-[border-color,box-shadow] duration-150 hover:border-faint focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-[var(--ring)] disabled:opacity-60 aria-[invalid=true]:border-danger";

export function Input({ className, ...p }: ComponentProps<"input">) {
  return <input className={cn(control, "h-9", className)} {...p} />;
}

export function Textarea({ className, ...p }: ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-20 py-2", className)} {...p} />;
}

export function Select({ className, children, ...p }: ComponentProps<"select">) {
  return (
    <select className={cn(control, "h-9 appearance-none bg-[length:12px] bg-[position:right_10px_center] rtl:bg-[position:left_10px_center] bg-no-repeat pe-8", className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5' fill='none' stroke='%238a93a3' stroke-width='1.5' stroke-linecap='round'/%3E%3C/svg%3E\")" }} {...p}>
      {children}
    </select>
  );
}

/**
 * Labeled form control. With htmlFor the label points at that id; without it the label
 * wraps the control, so every field gets an accessible name without managing ids.
 */
export function Field({ label, hint, children, htmlFor, required, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; htmlFor?: string; required?: boolean; className?: string }) {
  const text = (
    <span className="text-[13px] font-medium text-fg">
      {label}
      {required && <span className="ms-0.5 text-danger" aria-hidden>*</span>}
    </span>
  );
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {htmlFor ? (
        <>
          <label htmlFor={htmlFor}>{text}</label>
          {children}
        </>
      ) : (
        <label className="flex flex-col gap-1.5">
          {text}
          {children}
        </label>
      )}
      {hint && <p className="text-xs leading-relaxed text-muted">{hint}</p>}
    </div>
  );
}

export function FormMessage({ state }: { state?: { ok?: boolean; error?: string; message?: string } | null }) {
  if (!state || (!state.error && !state.message)) return null;
  const err = !!state.error;
  return (
    <p role={err ? "alert" : "status"} className={cn("animate-in rounded-md px-3 py-2 text-[13px]", err ? "bg-danger-soft text-danger" : "bg-success-soft text-success")}>
      {state.error ?? state.message}
    </p>
  );
}
