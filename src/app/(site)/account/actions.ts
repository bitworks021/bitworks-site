"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors, profileUpdateSchema, stepSchemas } from "@/lib/validation";
import type { FormState } from "@/app/(auth)/actions";

const blankToNull = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === "" || v === undefined ? null : v]));

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const v = await requireViewer("/account");
  if (!v.student) return { message: "No student profile on this account." };
  const r = profileUpdateSchema.safeParse(Object.fromEntries(form.entries()));
  // Includes the rule that at least one of father's, mother's or guardian's name is filled in.
  if (!r.success) return { errors: fieldErrors(r.error), message: "Please fix the highlighted fields." };
  const { updates_opt_in, ...rest } = r.data;
  const supabase = await createClient();
  // RLS + trigger: only this family's row, and class/DOB/consent cannot change.
  const { error } = await supabase.from("students")
    .update({ ...blankToNull(rest), updates_opt_in: updates_opt_in === "on" })
    .eq("user_id", v.id);
  if (error) return { message: "Could not save. Please try again." };
  revalidatePath("/account");
  return { ok: true, message: "Details saved." };
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  await requireViewer("/account");
  const r = z.object({ password: stepSchemas.account.shape.password, confirm_password: z.string() })
    .refine((x) => x.password === x.confirm_password, { message: "Passwords do not match", path: ["confirm_password"] })
    .safeParse(Object.fromEntries(form.entries()));
  if (!r.success) return { errors: fieldErrors(r.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: r.data.password });
  if (error) return { message: error.message };
  return { ok: true, message: "Password changed." };
}

export async function requestDeletion(_: FormState, form: FormData): Promise<FormState> {
  const v = await requireViewer("/account");
  const note = String(form.get("note") ?? "").slice(0, 1000);
  if (form.get("confirm") !== "DELETE") return { errors: { confirm: "Type DELETE to confirm" } };
  const supabase = await createClient();
  const { error } = await supabase.from("data_requests").insert({ user_id: v.id, kind: "delete", note });
  if (error) return { message: "Could not send the request. Please email support." };
  return { ok: true, message: "Request received. We will confirm by email within 7 days." };
}
