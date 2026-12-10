"use client";
import { useActionState } from "react";
import { loginAction } from "@/app/actions/auth";
import { Field, FormMessage, Input } from "@/components/ui/form";
import { Submit } from "@/components/ui/submit";

export function LoginForm({ labels }: { labels: { email: string; password: string; signIn: string } }) {
  const [state, action] = useActionState(loginAction, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label={labels.email} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" required autoFocus dir="ltr" className="text-start" />
      </Field>
      <Field label={labels.password} htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required dir="ltr" className="text-start" />
      </Field>
      <FormMessage state={state} />
      <Submit className="mt-1 h-10 w-full">{labels.signIn}</Submit>
    </form>
  );
}
