"use client";
import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { FormMessage } from "./form";

type State = { ok?: boolean; error?: string; message?: string } | null;

/**
 * Wraps a server action with pending/error/success feedback.
 * Success text is localized by the caller; server errors are already user-safe.
 */
export function ActionForm({
  action,
  children,
  savedLabel,
  className,
  reset,
  messagePosition = "bottom",
  id,
  confirm,
}: {
  id?: string;
  /** Asks for confirmation before submitting (destructive actions). */
  confirm?: string;
  action: (s: State, fd: FormData) => Promise<State>;
  children: ReactNode;
  savedLabel?: string;
  className?: string;
  reset?: boolean;
  messagePosition?: "top" | "bottom";
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && reset) ref.current?.reset();
  }, [state, reset]);
  const shown = state?.ok ? (savedLabel ? { message: savedLabel } : null) : state;
  return (
    <form ref={ref} id={id} action={formAction} className={className} onSubmit={confirm ? (e) => !window.confirm(confirm) && e.preventDefault() : undefined}>
      {messagePosition === "top" && <FormMessage state={shown} />}
      {children}
      {messagePosition === "bottom" && <FormMessage state={shown} />}
    </form>
  );
}
