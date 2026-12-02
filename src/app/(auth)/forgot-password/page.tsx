"use client";
import Link from "next/link";
import { useActionState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { requestReset, type FormState } from "../actions";
import { Alert, Button, Field } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestReset, null);
  return (
    <div className="mx-auto w-full max-w-sm">
      <h1 className="text-3xl font-bold">Reset your password</h1>
      <p className="mt-2 text-ink-2">We&apos;ll email you a secure link.</p>
      {state?.ok ? (
        <div className="mt-8"><Alert tone="ok" title="Check your inbox"><span className="flex gap-2"><MailCheck className="size-4 shrink-0" />{state.message}</span></Alert></div>
      ) : (
        <form action={action} className="mt-8 flex flex-col gap-5" noValidate>
          {state?.message && <Alert tone="bad">{state.message}</Alert>}
          <Field label="Email" name="email" required error={state?.errors?.email}>
            <input id="email" name="email" type="email" autoComplete="email" className="input" aria-invalid={Boolean(state?.errors?.email)} />
          </Field>
          <Button size="lg" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Send reset link</Button>
        </form>
      )}
      <p className="mt-8 text-center text-sm"><Link href="/login" className="font-semibold text-brand hover:underline">Back to sign in</Link></p>
    </div>
  );
}
