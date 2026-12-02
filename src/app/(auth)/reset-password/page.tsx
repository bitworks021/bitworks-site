"use client";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { updatePassword, type FormState } from "../actions";
import { Alert, Button, Field } from "@/components/ui";

export default function ResetPasswordPage() {
  const [state, action, pending] = useActionState<FormState, FormData>(updatePassword, null);
  return (
    <div className="mx-auto w-full max-w-sm">
      <h1 className="text-3xl font-bold">Choose a new password</h1>
      <form action={action} className="mt-8 flex flex-col gap-5" noValidate>
        {state?.message && <Alert tone="bad">{state.message}</Alert>}
        <Field label="New password" name="password" required error={state?.errors?.password} hint="At least 10 characters, with a letter and a number">
          <input id="password" name="password" type="password" autoComplete="new-password" className="input" aria-invalid={Boolean(state?.errors?.password)} />
        </Field>
        <Field label="Confirm password" name="confirm_password" required error={state?.errors?.confirm_password}>
          <input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" className="input" aria-invalid={Boolean(state?.errors?.confirm_password)} />
        </Field>
        <Button size="lg" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Save password</Button>
      </form>
    </div>
  );
}
