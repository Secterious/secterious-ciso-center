"use client";
import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "./button";

export function Submit({ children, pendingLabel, variant = "primary", size = "md", className }: { children: ReactNode; pendingLabel?: ReactNode; variant?: "primary" | "secondary" | "danger" | "ghost" | "subtle"; size?: "sm" | "md"; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} size={size} disabled={pending} aria-busy={pending} className={className}>
      {pending && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}
