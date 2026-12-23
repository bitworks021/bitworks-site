"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { DELIVERY } from "@/lib/config";
import type { FormState } from "@/app/(auth)/actions";

/** Every action checks the admin role first (pages are not enough), then uses the service client. */
async function adminCtx() {
  const v = await requireRole(["admin"], "/admin/courses");
  const db = createAdminClient();
  const audit = (action: string, target: string, details: Record<string, unknown> = {}) =>
    db.from("audit_log").insert({ actor: v.id, action, target, details });
  return { db, audit };
}

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");

/** One item per line; empty lines are ignored. */
const lines = (max: number, maxLen: number) => z.string().default("").transform((s) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))
  .pipe(z.array(z.string().max(maxLen, `Keep each line under ${maxLen} characters`)).max(max, `At most ${max} lines`));
/** "Left | right" per line (the right part is optional). */
const pairs = (max: number) => lines(max, 1200).transform((ls) => ls.map((l) => {
  const i = l.indexOf("|");
  return i < 0 ? [l, ""] : [l.slice(0, i).trim(), l.slice(i + 1).trim()];
}));

const CourseForm = z.object({
  title: z.string().trim().min(2, "Give the course a title").max(120),
  slug: z.string().trim().toLowerCase().max(60).default(""),
  subtitle: z.string().trim().max(200).default(""),
  summary: z.string().trim().max(2000).default(""),
  emoji: z.string().trim().max(16).default(""),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour"),
  audience: z.string().trim().max(80).default(""),
  duration: z.string().trim().max(80).default(""),
  format: z.string().trim().max(120).default(""),
  price: z.coerce.number({ message: "Enter a price in rupees" }).min(0, "The price cannot be negative").max(100000, "That price looks too high"),
  price_note: z.string().trim().max(120).default(""),
  grade: z.enum(["", "4", "5", "6", "7", "8"]).default(""),
  highlights: lines(12, 200),
  outcomes: lines(20, 300),
  requirements: lines(10, 200),
  modules: pairs(40),
  faqs: pairs(20),
  cta_label: z.string().trim().max(60).default(""),
  start_date: z.union([z.literal(""), z.iso.date("Pick a date")]).default(""),
  end_date: z.union([z.literal(""), z.iso.date("Pick a date")]).default(""),
  sort_order: z.coerce.number().int().min(0).max(10000).default(100),
});

/** Create or update a course page. Returns field errors for the form. */
export async function saveCatalogCourse(_: FormState, form: FormData): Promise<FormState> {
  const { db, audit } = await adminCtx();
  const id = form.get("id");
  const existingId = typeof id === "string" && /^[0-9a-f-]{36}$/.test(id) ? id : null;
  const raw = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string"));
  const parsed = CourseForm.safeParse(raw);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { errors, message: "Please fix the highlighted fields." };
  }
  const f = parsed.data;
  if (f.start_date && f.end_date && f.end_date < f.start_date) return { errors: { end_date: "The last day is before the first day." }, message: "Please fix the highlighted fields." };
  const delivery = form.getAll("delivery_modes").map(String).filter((m) => m in DELIVERY);
  const slug = f.slug ? slugify(f.slug) : slugify(f.title);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return { errors: { slug: "Use letters, numbers and dashes, e.g. summer-ai-camp" }, message: "Please fix the highlighted fields." };
  if (["new", "checkout"].includes(slug)) return { errors: { slug: "This address is reserved. Choose another one." } };

  const row = {
    slug, title: f.title, subtitle: f.subtitle, summary: f.summary, emoji: f.emoji || "📘", color: f.color.toLowerCase(),
    audience: f.audience, duration: f.duration, format: f.format, price_paise: Math.round(f.price * 100), price_note: f.price_note,
    grade: f.grade ? Number(f.grade) : null, highlights: f.highlights, outcomes: f.outcomes, requirements: f.requirements,
    modules: f.modules.map(([title, description]) => ({ title, description })), faqs: f.faqs.map(([q, a]) => ({ q, a })),
    cta_label: f.cta_label, is_published: form.get("is_published") === "on", sort_order: f.sort_order,
    start_date: f.start_date || null, end_date: f.end_date || null, delivery_modes: delivery,
  };

  let previousSlug: string | null = null;
  if (existingId) {
    const { data: before } = await db.from("catalog_courses").select("slug").eq("id", existingId).maybeSingle();
    if (!before) return { message: "This course no longer exists." };
    previousSlug = before.slug;
  }
  const { data, error } = existingId
    ? await db.from("catalog_courses").update(row).eq("id", existingId).select("id").single()
    : await db.from("catalog_courses").insert(row).select("id").single();
  if (error || !data) {
    if (error?.code === "23505" && /grade/.test(error.message)) return { errors: { grade: `Class ${f.grade} already has a course page.` } };
    if (error?.code === "23505") return { errors: { slug: "Another course already uses this address." } };
    if (error?.code === "PGRST204") return { message: "The course dates are not set up in the database yet. Run supabase/migrations/20261220090000_page_builder.sql first." };
    if (error?.code === "42P01") return { message: "The course tables are missing. Run supabase/migrations/20261130120000_course_catalog.sql first." };
    return { message: "Could not save the course. Please try again." };
  }

  // A course linked to a class lab: keep the class price, on-sale flag and names in step,
  // because the class checkout, dashboard and receipts read them from `courses`.
  if (row.grade) {
    await db.from("courses").update({
      price_paise: row.price_paise, is_active: row.is_published, title: row.title,
      tagline: row.subtitle || row.title, description: row.summary || row.subtitle || row.title,
    }).eq("grade", row.grade);
  }

  await audit(existingId ? "catalog.update" : "catalog.create", data.id, { slug, price: f.price, published: row.is_published, grade: row.grade });
  for (const p of ["/", "/courses", `/courses/${slug}`, "/admin/courses", `/admin/courses/${data.id}`,
    ...(previousSlug && previousSlug !== slug ? [`/courses/${previousSlug}`] : [])]) revalidatePath(p);
  if (!existingId) redirect(`/admin/courses/${data.id}?created=1`);
  return { ok: true, message: row.is_published ? "Saved. The course page is live." : "Saved as a draft. Only admins can see it." };
}

const MaterialForm = z.object({
  id: z.string().uuid().optional(), course_id: z.string().uuid(),
  title: z.string().trim().min(1, "Give the lesson a title").max(160), note: z.string().trim().max(4000).default(""),
  url: z.union([z.literal(""), z.url({ protocol: /^https?$/, message: "Paste a full link that starts with https://" }).max(1000, "This link is too long")]),
  position: z.coerce.number({ message: "Enter a number" }).int("Enter a whole number").min(0).max(10000),
});

/** Add or change a lesson that students see after payment. */
export async function saveMaterial(_: FormState, form: FormData): Promise<FormState> {
  const { db, audit } = await adminCtx();
  const raw = Object.fromEntries([...form.entries()].map(([k, v]) => [k, typeof v === "string" ? v.trim() : v]));
  const parsed = MaterialForm.safeParse(raw);
  if (!parsed.success) return { errors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])), message: "Please fix the highlighted fields." };
  const { id, ...row } = parsed.data;
  const { data, error } = id
    ? await db.from("course_materials").update(row).eq("id", id).eq("course_id", row.course_id).select("id").maybeSingle()
    : await db.from("course_materials").insert(row).select("id").single();
  if (error?.code === "42P01" || error?.code === "PGRST205") return { message: "Lessons are not set up in the database yet. Run supabase/migrations/20261221090000_course_materials.sql first." };
  if (error || !data) return { message: "Could not save the lesson. Please try again." };
  await audit(id ? "material.update" : "material.create", data.id, { course: row.course_id, title: row.title });
  revalidatePath(`/admin/courses/${row.course_id}`);
  return { ok: true, message: id ? "Lesson saved." : "Lesson added." };
}

export async function deleteMaterial(form: FormData) {
  const { db, audit } = await adminCtx();
  const id = z.string().uuid().parse(form.get("id"));
  const { data } = await db.from("course_materials").delete().eq("id", id).select("course_id, title").maybeSingle();
  if (!data) return;
  await audit("material.delete", id, data);
  revalidatePath(`/admin/courses/${data.course_id}`);
}

/** Publish or unpublish from the course list. */
export async function setCoursePublished(form: FormData) {
  const { db, audit } = await adminCtx();
  const id = z.string().uuid().parse(form.get("id"));
  const publish = form.get("publish") === "1";
  const { data } = await db.from("catalog_courses").update({ is_published: publish }).eq("id", id).select("slug, grade").single();
  if (data?.grade) await db.from("courses").update({ is_active: publish }).eq("grade", data.grade);
  await audit(publish ? "catalog.publish" : "catalog.unpublish", id);
  for (const p of ["/", "/courses", "/admin/courses", ...(data ? [`/courses/${data.slug}`] : [])]) revalidatePath(p);
}

/** Delete a course page. Not allowed once someone has ordered it, or for a class lab page. */
export async function deleteCatalogCourse(_: FormState, form: FormData): Promise<FormState> {
  const { db, audit } = await adminCtx();
  const id = z.string().uuid().parse(form.get("id"));
  const { data: c } = await db.from("catalog_courses").select("slug, grade, title").eq("id", id).maybeSingle();
  if (!c) return { message: "This course no longer exists." };
  if (c.grade) return { message: `This is the page for the Class ${c.grade} lab. Unpublish it instead of deleting it.` };
  const { count } = await db.from("course_orders").select("id", { count: "exact", head: true }).eq("course_id", id);
  if (count) return { message: "Students have ordered this course, so it cannot be deleted. Unpublish it instead." };
  const { error } = await db.from("catalog_courses").delete().eq("id", id);
  if (error) return { message: "Could not delete the course." };
  await audit("catalog.delete", id, { slug: c.slug, title: c.title });
  for (const p of ["/", "/courses", "/admin/courses", `/courses/${c.slug}`]) revalidatePath(p);
  redirect("/admin/courses?deleted=1");
}
