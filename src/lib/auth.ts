import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import type { Grade } from "@/lib/config";

export type Role = "student" | "teacher" | "admin";

export type Student = {
  user_id: string; first_name: string; last_name: string; date_of_birth: string; gender: string | null; grade: Grade;
  school_name: string; school_board: string | null; school_city: string; section: string | null; roll_number: string | null;
  address_line1: string; address_line2: string | null; city: string; district: string | null; state: string; pincode: string;
  father_name: string | null; mother_name: string | null; guardian_name: string | null;
  parent_phone: string; alt_phone: string | null; parent_email: string; registered_by: string;
  camera_consent: boolean; updates_opt_in: boolean; consent_at: string; created_at: string;
};

export type Enrolment = { id: string; grade: Grade; academic_year: string; valid_from: string; valid_until: string; revoked: boolean };

export type Viewer = {
  id: string;
  email: string;
  role: Role;
  fullName: string;
  student: Student | null;
  /** All class enrolments that were not revoked (any academic year). */
  enrolments: Enrolment[];
  /** Classes the student can open today (paid and within the access dates). A student may have several. */
  activeGrades: Grade[];
  /** Classes a teacher may open (any school). */
  teacherGrades: Grade[];
  /** What a teacher teaches: a class at one school. They see only those students. */
  teacherAssignments: TeacherAssignment[];
};

/** A class at one school. `school_key` is the school name ignoring case and extra spaces. */
export type TeacherAssignment = { school_key: string; school_name: string; grade: Grade };

/** Who is signed in (verified with the auth server). Cached for one request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  await connection(); // always render per request: these pages depend on who is signed in
  if (!env.isConfigured()) return null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: student }, { data: enrolments }, { data: tg }] = await Promise.all([
    supabase.from("profiles").select("role, full_name").eq("id", user.id).maybeSingle(),
    supabase.from("students").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("enrolments").select("id, grade, academic_year, valid_from, valid_until, revoked").eq("user_id", user.id),
    supabase.from("teacher_grades").select("school_name, school_key, grade").eq("teacher_id", user.id),
  ]);

  const valid = ((enrolments ?? []) as Enrolment[]).filter((e) => !e.revoked);
  const today = new Date().toISOString().slice(0, 10);
  const activeGrades = [...new Set(valid.filter((e) => e.valid_from <= today && today <= e.valid_until).map((e) => e.grade))].sort();

  return {
    id: user.id,
    email: user.email ?? "",
    role: (profile?.role ?? "student") as Role,
    fullName: profile?.full_name || [student?.first_name, student?.last_name].filter(Boolean).join(" ") || user.email || "",
    student: (student as Student) ?? null,
    enrolments: valid,
    activeGrades,
    teacherGrades: [...new Set((tg ?? []).map((r) => r.grade as Grade))].sort(),
    teacherAssignments: (tg ?? []).filter((r) => r.school_key).map((r) => ({ school_key: r.school_key as string, school_name: r.school_name as string, grade: r.grade as Grade })),
  };
});

export async function requireViewer(next = "/dashboard") {
  const v = await getViewer();
  if (!v) redirect(`/login?next=${encodeURIComponent(next)}`);
  return v;
}

export async function requireRole(roles: Role[], next = "/dashboard") {
  const v = await requireViewer(next);
  if (!roles.includes(v.role)) redirect("/dashboard?denied=1");
  return v;
}

/** The student's enrolment for `grade` that is active today, if any. */
export function activeEnrolment(v: Viewer, grade: Grade): Enrolment | null {
  const today = new Date().toISOString().slice(0, 10);
  return v.enrolments.find((e) => e.grade === grade && e.valid_from <= today && today <= e.valid_until) ?? null;
}

/**
 * Can this viewer open class `grade`?
 *  - students: any class they have an active (paid) enrolment for; a student may take several classes
 *  - teachers: the classes they are assigned to
 *  - admins: every class
 */
export function canAccessGrade(v: Viewer, grade: Grade): { ok: boolean; reason?: "other-class" | "unpaid" | "no-profile" } {
  if (v.role === "admin") return { ok: true };
  if (v.role === "teacher") return v.teacherGrades.includes(grade) ? { ok: true } : { ok: false, reason: "other-class" };
  if (!v.student) return { ok: false, reason: "no-profile" };
  if (!v.activeGrades.includes(grade)) return { ok: false, reason: "unpaid" };
  return { ok: true };
}
