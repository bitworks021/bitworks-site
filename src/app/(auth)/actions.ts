"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { site } from "@/lib/config";
import { fieldErrors, stepSchemas, STEP_ORDER } from "@/lib/validation";

export type FormState = { ok?: boolean; message?: string; errors?: Record<string, string>; step?: string; next?: string } | null;

const safeNext = (n: unknown) => (typeof n === "string" && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard");

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : env.siteUrl();
}

// ------------------------------------------------------------------ sign in
export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  if (!env.isConfigured()) return { message: "The site is not connected to its database yet (see README)." };
  const parsed = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) }).safeParse({
    email: form.get("email"), password: form.get("password"),
  });
  if (!parsed.success) return { message: "Enter your email and password." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (/confirm/i.test(error.message)) return { message: "Please confirm your email first – check your inbox for our link." };
    return { message: "That email and password don't match. Try again or reset your password." };
  }
  redirect(safeNext(form.get("next")));
}

// ------------------------------------------------------------------ register
export async function register(_: FormState, form: FormData): Promise<FormState> {
  if (!env.isConfigured()) return { message: "The site is not connected to its database yet (see README)." };
  const raw = Object.fromEntries(form.entries());
  const data: Record<string, unknown> = {};
  for (const step of STEP_ORDER) {
    const r = stepSchemas[step].safeParse(raw);
    if (!r.success) return { errors: fieldErrors(r.error), step, message: "Please fix the highlighted fields." };
    Object.assign(data, r.data);
  }
  const { email, password, confirm_password: _c, terms: _t, ...rest } = data as Record<string, unknown> & { email: string; password: string };
  void _c; void _t;


  // After confirming the email, go back to the course the parent picked (only our own course pages).
  // Registering never depends on paying: the parent pays later, from the course page.
  const nextRaw = form.get("next");
  const afterConfirm = typeof nextRaw === "string" && /^\/courses\/[a-z0-9-]{1,60}$/.test(nextRaw) ? `${nextRaw}?welcome=1` : "/dashboard?welcome=1";
  const supabase = await createClient();
  const { data: created, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${await origin()}/auth/confirm?next=${encodeURIComponent(afterConfirm)}`,
      data: {
        ...rest,
        grade: String(rest.grade),
        parent_consent: rest.parent_consent === "on",
        camera_consent: rest.camera_consent === "on",
        updates_opt_in: rest.updates_opt_in === "on",
        consent_version: site.consentVersion,
      },
    },
  });
  if (error) {
    // Shown in the terminal running the site, so the real cause is never hidden.
    console.error(`[register] Supabase sign-up failed: code=${error.code ?? "?"} status=${error.status ?? "?"} message=${error.message}`);
    const code = error.code ?? "";
    if (code === "weak_password" || /password/i.test(error.message)) return { errors: { password: error.message }, step: "account" };
    if (code === "email_address_invalid") return { errors: { email: "This email address cannot be used. Please use another one." }, step: "account" };
    if (code === "email_address_not_authorized" || /not authorized/i.test(error.message)) {
      return { message: "We could not send the confirmation email to this address. (Site owner: Supabase's built-in email sender only sends to your Supabase team's addresses. Add your own SMTP in Supabase → Authentication → Emails, or test with a team member's email.)" };
    }
    if (code === "over_email_send_rate_limit" || /rate|too many/i.test(error.message)) {
      return { message: "Too many sign-up emails were sent in the last hour. Please wait and try again. (Site owner: Supabase's built-in email sender allows only a few emails per hour; add your own SMTP to lift this.)" };
    }
    if (/database error/i.test(error.message)) return { message: "We could not save the student's details. Please check every step and try again." };
    return { message: "We could not create the account. Please check the details and try again." };
  }
  // Already signed in when email confirmation is switched off in Supabase.
  return { ok: true, message: email, next: created.session ? afterConfirm : undefined };
}

// ------------------------------------------------------------------ password reset
export async function requestReset(_: FormState, form: FormData): Promise<FormState> {
  if (!env.isConfigured()) return { message: "The site is not connected to its database yet." };
  const email = z.string().trim().toLowerCase().email().safeParse(form.get("email"));
  if (!email.success) return { errors: { email: "Enter a valid email" } };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email.data, { redirectTo: `${await origin()}/auth/confirm?next=/reset-password` });
  // Same answer whether or not the email exists (prevents account discovery).
  return { ok: true, message: "If that email has an account, a reset link is on its way." };
}

export async function updatePassword(_: FormState, form: FormData): Promise<FormState> {
  const r = z.object({
    password: stepSchemas.account.shape.password,
    confirm_password: z.string(),
  }).refine((v) => v.password === v.confirm_password, { message: "Passwords do not match", path: ["confirm_password"] })
    .safeParse({ password: form.get("password"), confirm_password: form.get("confirm_password") });
  if (!r.success) return { errors: fieldErrors(r.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: r.data.password });
  if (error) return { message: "The reset link has expired. Please request a new one." };
  redirect("/dashboard?password=1");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
