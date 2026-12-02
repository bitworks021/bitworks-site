"use client";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { changePassword, requestDeletion, updateProfile } from "./actions";
import type { FormState } from "@/app/(auth)/actions";
import type { Student } from "@/lib/auth";
import { Alert, Button, Field } from "@/components/ui";
import { BOARDS, INDIAN_STATES } from "@/lib/validation";
import { ParentNames } from "@/app/(auth)/register/wizard";

function Status({ state }: { state: FormState }) {
  if (!state?.message) return null;
  return <div className="sm:col-span-2"><Alert tone={state.ok ? "ok" : "bad"}>{state.message}</Alert></div>;
}

export function ProfileForm({ student: s }: { student: Student }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateProfile, null);
  const e = (n: string) => state?.errors?.[n];
  const input = (name: keyof Student, label: string, required = false, extra: Record<string, unknown> = {}) => (
    <Field label={label} name={name} required={required} error={e(name)}>
      <input id={name} name={name} defaultValue={(s[name] as string) ?? ""} className="input" aria-invalid={Boolean(e(name))} {...extra} />
    </Field>
  );
  return (
    <form action={action} className="mt-6 grid gap-5 sm:grid-cols-2" noValidate>
      <Status state={state} />
      <h3 className="font-semibold text-ink-2 sm:col-span-2">School</h3>
      {/* The school decides which teachers see the student, so only an admin can change it. */}
      <Field label="School name" name="school_name" hint="To change the school, contact us.">
        <input id="school_name" name="school_name" value={s.school_name} readOnly className="input bg-sunk text-ink-2" />
      </Field>
      <Field label="Board" name="school_board">
        <select id="school_board" name="school_board" defaultValue={s.school_board ?? ""} className="input">
          <option value="">Select…</option>{BOARDS.map((b) => <option key={b}>{b}</option>)}
        </select>
      </Field>
      {input("school_city", "School city", true)}
      <div className="grid grid-cols-2 gap-3">{input("section", "Section")}{input("roll_number", "Roll no.")}</div>

      <h3 className="mt-2 font-semibold text-ink-2 sm:col-span-2">Residence</h3>
      {input("address_line1", "House / street", true)}
      {input("address_line2", "Area / landmark")}
      {input("city", "City / town", true)}
      {input("district", "District")}
      <Field label="State / UT" name="state" required error={e("state")}>
        <select id="state" name="state" defaultValue={s.state} className="input">{INDIAN_STATES.map((x) => <option key={x}>{x}</option>)}</select>
      </Field>
      {input("pincode", "PIN code", true, { inputMode: "numeric", maxLength: 6 })}

      <h3 className="mt-2 font-semibold text-ink-2 sm:col-span-2">Parents / guardian</h3>
      <ParentNames err={e} values={s} />
      {input("parent_email", "Parent email", true, { type: "email" })}
      {input("parent_phone", "Parent mobile", true, { inputMode: "numeric" })}
      {input("alt_phone", "Alternate number", false, { inputMode: "numeric" })}
      <label className="flex items-center gap-3 text-sm sm:col-span-2">
        <input type="checkbox" name="updates_opt_in" defaultChecked={s.updates_opt_in} className="size-[18px] accent-[var(--brand)]" /> Send me class updates and tips
      </label>
      <div className="sm:col-span-2"><Button disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Save details</Button></div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, null);
  return (
    <form action={action} className="mt-4 grid gap-5 sm:grid-cols-2" noValidate>
      <Status state={state} />
      <Field label="New password" name="password" required error={state?.errors?.password} hint="10+ characters, a letter and a number">
        <input id="password" name="password" type="password" autoComplete="new-password" className="input" />
      </Field>
      <Field label="Confirm password" name="confirm_password" required error={state?.errors?.confirm_password}>
        <input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" className="input" />
      </Field>
      <div><Button variant="secondary" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Update password</Button></div>
    </form>
  );
}

export function DeletionForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestDeletion, null);
  return (
    <details className="mt-6 rounded-2xl border border-bad/30 p-4">
      <summary className="cursor-pointer font-semibold text-bad">Request account deletion</summary>
      {state?.ok ? <div className="mt-4"><Alert tone="ok">{state.message}</Alert></div> : (
        <form action={action} className="mt-4 grid gap-4" noValidate>
          {state?.message && <Alert tone="bad">{state.message}</Alert>}
          <p className="text-sm text-ink-2">We delete the student&apos;s profile, progress and saved work. Payment records are kept only as long as tax law requires. Access to the lab ends.</p>
          <Field label="Anything we should know?" name="note"><textarea id="note" name="note" rows={2} className="input" maxLength={1000} /></Field>
          <Field label='Type "DELETE" to confirm' name="confirm" required error={state?.errors?.confirm}><input id="confirm" name="confirm" className="input" autoComplete="off" /></Field>
          <div><Button variant="danger" disabled={pending}>Send deletion request</Button></div>
        </form>
      )}
    </details>
  );
}
