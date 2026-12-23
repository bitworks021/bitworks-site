"use client";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Loader2, MailCheck, MapPin, School, ShieldCheck, User, Users } from "lucide-react";
import clsx from "clsx";
import { register, type FormState } from "../actions";
import { Alert, Button, Field } from "@/components/ui";
import { BOARDS, INDIAN_STATES, STEP_ORDER, fieldErrors, stepSchemas, type StepKey } from "@/lib/validation";
import { classMeta, GRADES } from "@/lib/config";

const STEPS: Record<StepKey, { title: string; icon: ReactNode; blurb: string }> = {
  student: { title: "Student", icon: <User className="size-4" />, blurb: "Who will be learning?" },
  school: { title: "School", icon: <School className="size-4" />, blurb: "Where does the student study?" },
  address: { title: "Residence", icon: <MapPin className="size-4" />, blurb: "Your home address (for receipts and records)." },
  parents: { title: "Parents", icon: <Users className="size-4" />, blurb: "Parent or guardian contact details." },
  account: { title: "Account", icon: <ShieldCheck className="size-4" />, blurb: "Sign-in details and consent." },
};
const DRAFT_KEY = "bw_register_draft";
const NO_DRAFT = new Set(["password", "confirm_password"]);

export function RegisterWizard({ initialGrade, next = "" }: { initialGrade: string; next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(register, null);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [grade, setGrade] = useState(initialGrade);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const key = STEP_ORDER[step];

  // Server-side errors: jump to the step that failed.
  useEffect(() => {
    if (state?.errors) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sync server errors into the wizard
      setErrors(state.errors);
      const i = STEP_ORDER.indexOf(state.step as StepKey);
      if (i >= 0) setStep(i);
    }
    if (state?.ok) { try { sessionStorage.removeItem(DRAFT_KEY); } catch {} }
  }, [state]);

  // Restore an unfinished form (never passwords).
  useEffect(() => {
    try {
      const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "{}") as Record<string, string>;
      const f = formRef.current; if (!f) return;
      for (const [k, v] of Object.entries(draft)) {
        const el = f.elements.namedItem(k);
        if (el instanceof RadioNodeList) (f.querySelector(`input[name="${k}"][value="${CSS.escape(v)}"]`) as HTMLInputElement | null)?.click();
        else if (el instanceof HTMLInputElement && el.type === "checkbox") el.checked = v === "on";
        else if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) el.value = v;
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore the saved class choice
      if (draft.grade && !initialGrade) setGrade(draft.grade);
    } catch {}
  }, [initialGrade]);

  function saveDraft() {
    const f = formRef.current; if (!f) return;
    const out: Record<string, string> = {};
    new FormData(f).forEach((v, k) => { if (!NO_DRAFT.has(k) && typeof v === "string") out[k] = v; });
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(out)); } catch {}
  }

  function validate(k: StepKey) {
    const data = Object.fromEntries(new FormData(formRef.current!).entries());
    const r = stepSchemas[k].safeParse(data);
    const e: Record<string, string> = r.success ? {} : fieldErrors(r.error);
    setErrors(e);
    if (Object.keys(e).length) {
      const first = Object.keys(e)[0];
      (formRef.current?.querySelector(`[name="${first}"]`) as HTMLElement | null)?.focus();
    }
    return !Object.keys(e).length;
  }

  function go(delta: number) {
    if (delta > 0 && !validate(key)) return;
    saveDraft();
    setDir(delta);
    setStep((s) => Math.min(STEP_ORDER.length - 1, Math.max(0, s + delta)));
    setErrors({});
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  if (state?.ok) {
    return (
      <motion.div initial={{ opacity: 0, scale: .97 }} animate={{ opacity: 1, scale: 1 }} className="card mt-8 p-8 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-ok/15 text-ok"><MailCheck className="size-8" /></div>
        <h2 className="mt-5 text-2xl font-bold">{state.next ? "You are registered" : "Almost done: check your email"}</h2>
        {state.next ? <>
        <p className="mt-2 text-ink-2">Your account is ready. You can pay for a course now or later.</p>
        <Link href={state.next} className="mt-6 inline-block font-semibold text-brand hover:underline">Continue →</Link>
        </> : <>
        <p className="mt-2 text-ink-2">We sent a confirmation link to <strong className="text-ink">{state.message}</strong>. Open it to finish registering. You can pay for a course now or later.</p>
        <p className="mt-4 text-sm text-ink-3">No email after 5 minutes? Check Spam/Promotions.</p>
        <Link href="/login" className="mt-6 inline-block font-semibold text-brand hover:underline">Go to sign in →</Link>
        </>}
      </motion.div>
    );
  }

  const err = (n: string) => errors[n] ?? state?.errors?.[n];
  const inv = (n: string) => ({ "aria-invalid": Boolean(err(n)), "aria-describedby": err(n) ? `${n}-error` : undefined });

  return (
    <div className="mt-8">
      {/* stepper */}
      <ol className="mb-8 grid grid-cols-5 gap-2" aria-label="Registration steps">
        {STEP_ORDER.map((k, i) => (
          <li key={k} className="flex flex-col gap-2">
            <div className="h-1.5 overflow-hidden rounded-full bg-line">
              <motion.div className="h-full bg-brand" initial={false} animate={{ width: i < step ? "100%" : i === step ? "50%" : "0%" }} />
            </div>
            <span className={clsx("flex items-center gap-1.5 text-xs font-semibold", i <= step ? "text-ink" : "text-ink-3")} aria-current={i === step ? "step" : undefined}>
              <span className={clsx("grid size-5 place-items-center rounded-full text-[10px]", i < step ? "bg-ok text-white" : i === step ? "bg-brand text-white" : "bg-sunk text-ink-3")}>
                {i < step ? <Check className="size-3" /> : i + 1}
              </span>
              <span className="hidden sm:inline">{STEPS[k].title}</span>
            </span>
          </li>
        ))}
      </ol>

      <form ref={formRef} action={action} onChange={saveDraft} noValidate data-dir={dir} className="wizard card overflow-hidden p-6 sm:p-8"
        onKeyDown={(e) => { if (e.key === "Enter" && step < STEP_ORDER.length - 1 && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); go(1); } }}>
        {next && <input type="hidden" name="next" value={next} />}
        <h2 ref={headingRef} tabIndex={-1} className="flex items-center gap-2 text-xl font-bold outline-none">
          <span className="grid size-8 place-items-center rounded-xl bg-brand-soft text-brand">{STEPS[key].icon}</span>
          {STEPS[key].title}
        </h2>
        <p className="mb-6 mt-1 text-sm text-ink-2">{STEPS[key].blurb}</p>
        {state?.message && !state.ok && <div className="mb-5"><Alert tone="bad">{state.message}</Alert></div>}

        {/* All steps stay in the form (hidden when not active) so the final submit sends everything. */}
        <fieldset hidden={key !== "student"} className="grid gap-5 sm:grid-cols-2">
          <legend className="sr-only">Student details</legend>
          <Field label="First name" name="first_name" required error={err("first_name")}>
            <input id="first_name" name="first_name" className="input" autoComplete="off" {...inv("first_name")} />
          </Field>
          <Field label="Last name" name="last_name" required error={err("last_name")}>
            <input id="last_name" name="last_name" className="input" autoComplete="off" {...inv("last_name")} />
          </Field>
          <Field label="Date of birth" name="date_of_birth" required error={err("date_of_birth")}>
            <input id="date_of_birth" name="date_of_birth" type="date" className="input" max={new Date().toISOString().slice(0, 10)} {...inv("date_of_birth")} />
          </Field>
          <Field label="Gender" name="gender" error={err("gender")}>
            <select id="gender" name="gender" className="input" defaultValue="">
              <option value="">Prefer not to say</option><option value="female">Girl</option><option value="male">Boy</option><option value="other">Other</option>
            </select>
          </Field>
          <div className="sm:col-span-2">
            <p className="mb-2 text-sm font-semibold">Class the student is in this year <span className="text-bad">*</span></p>
            <div role="radiogroup" aria-label="Class" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {GRADES.map((g) => (
                <label key={g} className={clsx("relative flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 p-4 text-center transition",
                  grade === String(g) ? "border-brand bg-brand-soft" : "border-line hover:border-line-2")}>
                  <input type="radio" name="grade" value={g} checked={grade === String(g)} onChange={() => setGrade(String(g))} className="sr-only" />
                  <span className="text-2xl" aria-hidden>{classMeta[g].emoji}</span>
                  <span className="font-bold">Class {g}</span>
                  <span className="text-[11px] text-ink-3">{classMeta[g].mode}</span>
                </label>
              ))}
            </div>
            {err("grade") && <p role="alert" className="mt-1.5 text-[13px] font-medium text-bad">{err("grade")}</p>}
            <p className="mt-2 text-[13px] text-ink-3">This is the student&apos;s home class. You can add more classes from the dashboard after registering; each one opens after you pay for it.</p>
          </div>
        </fieldset>

        <fieldset hidden={key !== "school"} className="grid gap-5 sm:grid-cols-2">
          <legend className="sr-only">School</legend>
          <Field label="School name" name="school_name" required error={err("school_name")} className="sm:col-span-2"
            hint="Write the full school name. The student's teachers at this school will see their progress.">
            <input id="school_name" name="school_name" className="input" autoComplete="organization" {...inv("school_name")} />
          </Field>
          <Field label="Board" name="school_board">
            <select id="school_board" name="school_board" className="input" defaultValue="">
              <option value="">Select…</option>{BOARDS.map((b) => <option key={b}>{b}</option>)}
            </select>
          </Field>
          <Field label="School city" name="school_city" required error={err("school_city")}>
            <input id="school_city" name="school_city" className="input" {...inv("school_city")} />
          </Field>
          <Field label="Section" name="section"><input id="section" name="section" className="input" placeholder="e.g. B" /></Field>
          <Field label="Roll number" name="roll_number"><input id="roll_number" name="roll_number" className="input" /></Field>
        </fieldset>

        <AddressFields hidden={key !== "address"} err={err} inv={inv} />

        <fieldset hidden={key !== "parents"} className="grid gap-5 sm:grid-cols-2">
          <legend className="sr-only">Parents or guardian</legend>
          <ParentNames err={err} />
          <div className="sm:col-span-2">
            <p className="mb-2 text-sm font-semibold">I am the student&apos;s <span className="text-bad">*</span></p>
            <div role="radiogroup" className="flex flex-wrap gap-2">
              {["father", "mother", "guardian"].map((r) => (
                <label key={r} className="cursor-pointer">
                  <input type="radio" name="registered_by" value={r} className="peer sr-only" />
                  <span className="inline-block rounded-full border-2 border-line px-4 py-2 text-sm font-semibold capitalize transition peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:text-brand peer-focus-visible:ring-4 peer-focus-visible:ring-[var(--ring)]">{r}</span>
                </label>
              ))}
            </div>
            {err("registered_by") && <p role="alert" className="mt-1.5 text-[13px] font-medium text-bad">{err("registered_by")}</p>}
          </div>
          <Field label="Parent mobile number" name="parent_phone" required error={err("parent_phone")} hint="10 digits, used for important updates only">
            <div className="flex">
              <span className="grid place-items-center rounded-l-xl border-[1.5px] border-r-0 border-line-2 bg-sunk px-3 text-sm text-ink-2">+91</span>
              <input id="parent_phone" name="parent_phone" inputMode="numeric" autoComplete="tel-national" maxLength={14} className="input rounded-l-none" {...inv("parent_phone")} />
            </div>
          </Field>
          <Field label="Alternate number" name="alt_phone" error={err("alt_phone")}>
            <input id="alt_phone" name="alt_phone" inputMode="numeric" maxLength={14} className="input" {...inv("alt_phone")} />
          </Field>
          <Field label="Parent email" name="parent_email" required error={err("parent_email")} className="sm:col-span-2">
            <input id="parent_email" name="parent_email" type="email" autoComplete="email" className="input" {...inv("parent_email")} />
          </Field>
        </fieldset>

        <fieldset hidden={key !== "account"} className="grid gap-5">
          <legend className="sr-only">Account and consent</legend>
          <Field label="Sign-in email" name="email" required error={err("email")} hint="Use the parent's email. You'll confirm it from your inbox.">
            <input id="email" name="email" type="email" autoComplete="username" className="input" {...inv("email")} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Password" name="password" required error={err("password")} hint="10+ characters, a letter and a number">
              <input id="password" name="password" type="password" autoComplete="new-password" className="input" {...inv("password")} />
            </Field>
            <Field label="Confirm password" name="confirm_password" required error={err("confirm_password")}>
              <input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" className="input" {...inv("confirm_password")} />
            </Field>
          </div>
          <div className="space-y-3 rounded-2xl bg-sunk p-4">
            <Check2 name="parent_consent" error={err("parent_consent")} required>
              I am the student&apos;s parent or legal guardian. I consent to {"BITworks"} processing my child&apos;s details as described in the{" "}
              <Link href="/legal/privacy" target="_blank" className="font-semibold text-brand underline">Privacy policy</Link>.
            </Check2>
            <Check2 name="camera_consent">
              My child may use camera-based activities. <span className="text-ink-3">(Video is processed only on this computer and is never uploaded.)</span>
            </Check2>
            <Check2 name="terms" error={err("terms")} required>
              I accept the <Link href="/legal/terms" target="_blank" className="font-semibold text-brand underline">Terms</Link> and{" "}
              <Link href="/legal/refunds" target="_blank" className="font-semibold text-brand underline">Refund policy</Link>.
            </Check2>
            <Check2 name="updates_opt_in">Send me class updates and tips on email/WhatsApp (optional).</Check2>
          </div>
        </fieldset>

        <div className="mt-8 flex items-center justify-between gap-3">
          <Button type="button" variant="ghost" onClick={() => go(-1)} disabled={step === 0} className={step === 0 ? "invisible" : ""}>
            <ArrowLeft className="size-4" /> Back
          </Button>
          {/* Separate keys: otherwise React reuses the "Continue" button as the submit button
              during the same click, and the browser submits the unfinished form. */}
          {step < STEP_ORDER.length - 1 ? (
            <Button key="continue" type="button" onClick={() => go(1)}>Continue <ArrowRight className="size-4" /></Button>
          ) : (
            <Button key="submit" type="submit" disabled={pending} onClick={(e) => { if (!validate("account")) e.preventDefault(); }}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Create account
            </Button>
          )}
        </div>
      </form>
      <p className="mt-4 text-center text-xs text-ink-3">Your progress on this form is kept in this browser tab until you finish.</p>
    </div>
  );
}

function Check2({ name, children, error, required }: { name: string; children: ReactNode; error?: string; required?: boolean }) {
  return (
    <div>
      <label className="flex cursor-pointer gap-3 text-sm leading-relaxed">
        <input type="checkbox" name={name} className="mt-1 size-[18px] shrink-0 accent-[var(--brand)]" aria-invalid={Boolean(error)} />
        <span>{children}{required && <span className="text-bad"> *</span>}</span>
      </label>
      {error && <p role="alert" className="ml-8 mt-1 text-[13px] font-medium text-bad">{error}</p>}
    </div>
  );
}

function AddressFields({ hidden, err, inv }: {
  hidden: boolean; err: (n: string) => string | undefined; inv: (n: string) => Record<string, unknown>;
}) {
  const [lookup, setLookup] = useState<"idle" | "busy" | "done" | "fail">("idle");
  // Auto-fill city, district and state from the PIN code (India Post public API).
  async function onPin(e: React.ChangeEvent<HTMLInputElement>) {
    const pin = e.target.value.trim();
    if (!/^[1-9]\d{5}$/.test(pin)) return;
    setLookup("busy");
    try {
      const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
      const [j] = await res.json();
      const po = j?.PostOffice?.[0];
      if (!po) throw new Error("none");
      const f = e.target.form!;
      const set = (n: string, v: string) => { const el = f.elements.namedItem(n) as HTMLInputElement | HTMLSelectElement; if (el && !el.value) el.value = v; };
      set("district", po.District); set("city", po.Block && po.Block !== "NA" ? po.Block : po.District);
      const st = INDIAN_STATES.find((s) => s.toLowerCase() === String(po.State).toLowerCase());
      if (st) (f.elements.namedItem("state") as HTMLSelectElement).value = st;
      setLookup("done");
    } catch { setLookup("fail"); }
  }
  return (
    <fieldset hidden={hidden} className="grid gap-5 sm:grid-cols-2">
      <legend className="sr-only">Residence</legend>
      <Field label="PIN code" name="pincode" required error={err("pincode")}
        hint={lookup === "busy" ? "Looking up your area…" : lookup === "done" ? "✓ Filled city and state, please check them" : "We'll fill in your city and state"}>
        <input id="pincode" name="pincode" inputMode="numeric" maxLength={6} autoComplete="postal-code" className="input" onChange={onPin} {...inv("pincode")} />
      </Field>
      <div className="hidden sm:block" />
      <Field label="House / flat, street" name="address_line1" required error={err("address_line1")} className="sm:col-span-2">
        <input id="address_line1" name="address_line1" className="input" autoComplete="address-line1" {...inv("address_line1")} />
      </Field>
      <Field label="Area / landmark" name="address_line2" className="sm:col-span-2">
        <input id="address_line2" name="address_line2" className="input" autoComplete="address-line2" />
      </Field>
      <Field label="City / town" name="city" required error={err("city")}>
        <input id="city" name="city" className="input" autoComplete="address-level2" {...inv("city")} />
      </Field>
      <Field label="District" name="district"><input id="district" name="district" className="input" /></Field>
      <Field label="State / UT" name="state" required error={err("state")} className="sm:col-span-2">
        <select id="state" name="state" className="input" defaultValue="" {...inv("state")}>
          <option value="" disabled>Select your state…</option>
          {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </Field>
    </fieldset>
  );
}

/**
 * Father's, mother's and guardian's name as one group: at least one must be filled in
 * (the same rule is checked on the server and in the database).
 */
export function ParentNames({ err, values }: { err: (n: string) => string | undefined; values?: Partial<Record<"father_name" | "mother_name" | "guardian_name", string | null>> }) {
  const groupError = err("parent_names");
  const box = (name: "father_name" | "mother_name" | "guardian_name", label: string, extra = "") => {
    const e = err(name);
    return (
      <Field label={label} name={name} error={e} hideOptional className={extra}>
        <input id={name} name={name} className="input" autoComplete="off" defaultValue={values?.[name] ?? undefined}
          aria-invalid={Boolean(e || groupError)} aria-describedby={e ? `${name}-error` : "parent_names-note"} />
      </Field>
    );
  };
  return (
    <div role="group" aria-labelledby="parent_names-label" className="grid gap-4 rounded-2xl border border-line p-4 sm:col-span-2 sm:grid-cols-2"
      style={groupError ? { borderColor: "var(--bad)" } : undefined}>
      <div className="sm:col-span-2">
        <p id="parent_names-label" className="text-sm font-semibold">Parent or guardian name <span className="text-bad" aria-hidden>*</span></p>
        {groupError
          ? <p id="parent_names-note" role="alert" className="mt-0.5 text-[13px] font-medium text-bad">{groupError}</p>
          : <p id="parent_names-note" className="mt-0.5 text-[13px] text-ink-3">Fill in at least one. Add a guardian if the student lives with one.</p>}
      </div>
      {box("father_name", "Father's name")}
      {box("mother_name", "Mother's name")}
      {box("guardian_name", "Guardian's name", "sm:col-span-2")}
    </div>
  );
}
