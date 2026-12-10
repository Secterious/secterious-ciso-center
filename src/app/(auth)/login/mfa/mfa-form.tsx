"use client";
import { useActionState } from "react";
import { mfaAction } from "@/app/actions/auth";
import { Field, FormMessage, Input } from "@/components/ui/form";
import { Submit } from "@/components/ui/submit";

export function MfaForm({ labels }: { labels: { code: string; verify: string } }) {
  const [state, action] = useActionState(mfaAction, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label={labels.code} htmlFor="code">
        <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required autoFocus dir="ltr" className="tabular text-center text-lg tracking-[0.3em]" />
      </Field>
      <FormMessage state={state} />
      <Submit className="h-10 w-full">{labels.verify}</Submit>
    </form>
  );
}
