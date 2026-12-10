"use client";
import { useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { buttonClass } from "./button";

/** Native <dialog> modal. Content (usually a server-action form) is rendered by the server. */
export function Modal({ trigger, title, children, variant = "primary", size = "md", closeLabel = "סגירה", wide }: { trigger: ReactNode; title: string; children: ReactNode; variant?: "primary" | "secondary" | "ghost" | "subtle"; size?: "sm" | "md"; closeLabel?: string; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={buttonClass(variant, size)} onClick={() => ref.current?.showModal()}>{trigger}</button>
      <dialog
        ref={ref}
        className={`m-auto w-[calc(100%-2rem)] ${wide ? "max-w-2xl" : "max-w-lg"} rounded-xl border border-border bg-surface p-0 text-fg shadow-lg backdrop:bg-black/40`}
        onClick={(e) => e.target === ref.current && ref.current?.close()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          <button type="button" aria-label={closeLabel} onClick={() => ref.current?.close()} className="grid size-8 place-items-center rounded-md text-muted hover:bg-bg-subtle"><X className="size-4" /></button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto px-5 py-4" data-modal-body>
          {children}
        </div>
      </dialog>
    </>
  );
}
