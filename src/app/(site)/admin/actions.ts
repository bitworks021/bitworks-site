"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { academicYear, validityFor } from "@/lib/academic-year";
import { schoolKey } from "@/lib/schools";

/** Every admin action checks the role first, then uses the service client and writes an audit entry. */
async function adminCtx() {
  const v = await requireRole(["admin"], "/admin");
  const db = createAdminClient();
  const audit = (action: string, target: string, details: Record<string, unknown> = {}) =>
    db.from("audit_log").insert({ actor: v.id, action, target, details });
  return { v, db, audit };
}

const grade = z.coerce.number().int().min(4).max(8);

export async function grantAccess(form: FormData) {
  const { db, audit } = await adminCtx();
  const userId = z.string().uuid().parse(form.get("user_id"));
  const { data: s } = await db.from("students").select("grade").eq("user_id", userId).single();
  if (!s) return;
  // Any class: a student may take several classes. Defaults to their home class.
  const g = form.get("grade") ? grade.parse(form.get("grade")) : s.grade;
  const ay = academicYear();
  const v = validityFor(ay.label);
  await db.from("enrolments").upsert({ user_id: userId, grade: g, academic_year: ay.label, valid_from: v.validFrom, valid_until: v.validUntil, source: "admin", revoked: false },
    { onConflict: "user_id,grade,academic_year" });
  await audit("enrolment.grant", userId, { grade: g, ay: ay.label });
  revalidatePath(`/admin/students/${userId}`);
}

export async function revokeAccess(form: FormData) {
  const { db, audit } = await adminCtx();
  const id = z.string().uuid().parse(form.get("enrolment_id"));
  const { data } = await db.from("enrolments").update({ revoked: true }).eq("id", id).select("user_id").single();
  await audit("enrolment.revoke", id);
  if (data) revalidatePath(`/admin/students/${data.user_id}`);
}

/** Open a course for a student who paid another way (cash, direct UPI) or gets it free. */
export async function grantCourse(form: FormData) {
  const { db, audit } = await adminCtx();
  const userId = z.string().uuid().parse(form.get("user_id")), courseId = z.string().uuid().parse(form.get("course_id"));
  const { data: c } = await db.from("catalog_courses").select("grade").eq("id", courseId).maybeSingle();
  if (!c || c.grade) return;                        // class labs have their own access, above
  const { error } = await db.from("course_enrolments").insert({ user_id: userId, course_id: courseId, source: "admin" });
  if (error && error.code !== "23505") throw new Error("Could not open the course. Please try again.");
  await audit("course.grant", userId, { course: courseId });
  revalidatePath(`/admin/students/${userId}`);
}

export async function removeCourse(form: FormData) {
  const { db, audit } = await adminCtx();
  const id = z.string().uuid().parse(form.get("enrolment_id"));
  const { data } = await db.from("course_enrolments").delete().eq("id", id).select("user_id, course_id").maybeSingle();
  if (!data) return;
  await audit("course.remove", data.user_id, { course: data.course_id });
  revalidatePath(`/admin/students/${data.user_id}`);
}

export async function changeClass(form: FormData) {
  const { db, audit } = await adminCtx();
  const userId = z.string().uuid().parse(form.get("user_id"));
  const g = grade.parse(form.get("grade"));
  await db.from("students").update({ grade: g }).eq("user_id", userId);
  await audit("student.change_class", userId, { grade: g });
  revalidatePath(`/admin/students/${userId}`);
}

export async function createCoupon(form: FormData) {
  const { db, audit } = await adminCtx();
  const c = z.object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/),
    percent_off: z.coerce.number().int().min(1).max(100),
    grade: z.union([grade, z.literal("").transform(() => null)]),
    max_uses: z.union([z.coerce.number().int().positive(), z.literal("").transform(() => null)]),
    valid_until: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("").transform(() => null)]),
  }).parse(Object.fromEntries(form.entries()));
  await db.from("coupons").insert(c);
  await audit("coupon.create", c.code, c);
  revalidatePath("/admin/coupons");
}

export async function toggleCoupon(form: FormData) {
  const { db, audit } = await adminCtx();
  const code = z.string().parse(form.get("code"));
  const active = form.get("active") === "true";
  await db.from("coupons").update({ active }).eq("code", code);
  await audit("coupon.toggle", code, { active });
  revalidatePath("/admin/coupons");
}

export async function postAnnouncement(form: FormData) {
  const { v, db, audit } = await adminCtx();
  const a = z.object({
    title: z.string().trim().min(3).max(120), body: z.string().trim().min(3).max(2000),
    grade: z.union([grade, z.literal("").transform(() => null)]), pinned: z.literal("on").optional(),
    school: z.string().trim().max(160).optional(),
  }).parse(Object.fromEntries(form.entries()));
  const school_key = a.school ? schoolKey(a.school) : null;
  await db.from("announcements").insert({ title: a.title, body: a.body, grade: a.grade, school_key, pinned: a.pinned === "on", created_by: v.id });
  await audit("announcement.create", a.title, { grade: a.grade, school: school_key });
  revalidatePath("/admin/announcements");
}

export async function deleteAnnouncement(form: FormData) {
  const { db, audit } = await adminCtx();
  const id = z.string().uuid().parse(form.get("id"));
  await db.from("announcements").delete().eq("id", id);
  await audit("announcement.delete", id);
  revalidatePath("/admin/announcements");
}

/** School names: required, at least 2 characters (matched ignoring case and extra spaces). */
const schoolName = z.string().trim().transform((s) => s.replace(/\s+/g, " ")).pipe(z.string().min(2, "Enter the school name").max(160));

/**
 * Set someone's role. For a teacher, also set the classes they teach at ONE school (replacing
 * their classes at that school; their classes at other schools are kept). They see only those students.
 */
export async function setRole(form: FormData) {
  const { v, db, audit } = await adminCtx();
  const email = z.string().trim().toLowerCase().email().parse(form.get("email"));
  const role = z.enum(["student", "teacher", "admin"]).parse(form.get("role"));
  const grades = form.getAll("grades").map((g) => grade.parse(g));
  const { data: p } = await db.from("profiles").select("id").eq("email", email).maybeSingle();
  if (!p) throw new Error("No account with that email. Ask them to sign up first.");
  if (p.id === v.id && role !== "admin") throw new Error("You cannot remove your own admin role.");
  // A teacher always needs a school: they only ever see that school's students.
  const school = role === "teacher" ? schoolName.safeParse(form.get("school") ?? "") : null;
  if (role === "teacher" && !school?.success) throw new Error("Choose the teacher's school.");
  if (role === "teacher" && !grades.length) throw new Error("Tick the classes the teacher teaches at that school.");
  await db.from("profiles").update({ role }).eq("id", p.id);
  if (role !== "teacher") await db.from("teacher_grades").delete().eq("teacher_id", p.id);
  else if (school?.success) {
    await db.from("teacher_grades").delete().eq("teacher_id", p.id).eq("school_key", schoolKey(school.data));
    await db.from("teacher_grades").insert(grades.map((g) => ({ teacher_id: p.id, school_name: school.data, grade: g })));
  }
  await audit("profile.set_role", p.id, { role, school: school?.success ? school.data : null, grades });
  revalidatePath("/admin/staff");
}

/** Remove one class at one school from a teacher. */
export async function removeAssignment(form: FormData) {
  const { db, audit } = await adminCtx();
  const teacherId = z.string().uuid().parse(form.get("teacher_id"));
  const key = z.string().min(1).max(200).parse(form.get("school_key"));
  const g = grade.parse(form.get("grade"));
  await db.from("teacher_grades").delete().eq("teacher_id", teacherId).eq("school_key", key).eq("grade", g);
  await audit("teacher.unassign", teacherId, { school: key, grade: g });
  revalidatePath("/admin/staff");
}

// ------------------------------------------------------------------ schools (from students' school names)
/**
 * Rename a school for all its students and teachers. Renaming to another school's name merges the
 * two (useful when parents spelled the same school differently).
 */
export async function renameSchool(form: FormData) {
  const { db, audit } = await adminCtx();
  const key = z.string().min(1).max(200).parse(form.get("key"));
  const name = schoolName.parse(form.get("name"));
  await db.from("students").update({ school_name: name }).eq("school_key", key);
  // Teachers: move their classes to the new name (skip ones they already have there).
  const { data: tg } = await db.from("teacher_grades").select("teacher_id, grade").eq("school_key", key);
  if (tg?.length && schoolKey(name) !== key) {
    await db.from("teacher_grades").delete().eq("school_key", key);
    await db.from("teacher_grades").upsert(tg.map((t) => ({ teacher_id: t.teacher_id, grade: t.grade, school_name: name })),
      { onConflict: "teacher_id,school_key,grade", ignoreDuplicates: true });
  } else if (tg?.length) {
    await db.from("teacher_grades").update({ school_name: name }).eq("school_key", key);
  }
  await db.from("announcements").update({ school_key: schoolKey(name) }).eq("school_key", key);
  await audit("school.rename", key, { name });
  revalidatePath("/admin/schools");
}

/** Change one student's school. */
export async function setStudentSchool(form: FormData) {
  const { db, audit } = await adminCtx();
  const userId = z.string().uuid().parse(form.get("user_id"));
  const name = schoolName.parse(form.get("school_name"));
  await db.from("students").update({ school_name: name }).eq("user_id", userId);
  await audit("student.set_school", userId, { school: name });
  revalidatePath(`/admin/students/${userId}`);
}

export async function closeRequest(form: FormData) {
  const { db, audit } = await adminCtx();
  const id = z.string().uuid().parse(form.get("id"));
  const status = z.enum(["done", "rejected"]).parse(form.get("status"));
  await db.from("data_requests").update({ status }).eq("id", id);
  await audit("data_request.close", id, { status });
  revalidatePath("/admin/requests");
}
