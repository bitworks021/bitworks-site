import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { classMeta, DELIVERY, isGrade, type Delivery, type Grade } from "@/lib/config";
import { FALLBACK, getCourses } from "@/lib/courses";

/**
 * A course page in the catalog (/courses/<slug>). Admins create and edit these.
 * A course linked to a class lab (grade 3-8) is bought through the class checkout
 * and its price lives in the `courses` table; any other course is bought through
 * /courses/<slug>/checkout.
 */
export type CatalogCourse = {
  id: string; slug: string; title: string; subtitle: string; summary: string; emoji: string; color: string;
  audience: string; duration: string; format: string; price_paise: number; price_note: string;
  grade: Grade | null; highlights: string[]; outcomes: string[]; requirements: string[];
  modules: { title: string; description: string }[]; faqs: { q: string; a: string }[];
  cta_label: string; is_published: boolean; sort_order: number;
  start_date: string | null; end_date: string | null; delivery_modes: Delivery[];
};

/** Pages for the five classes, used until the database (and its migration) is in place. */
function fallbackCatalog(): CatalogCourse[] {
  return FALLBACK.map((c) => {
    const m = classMeta[c.grade];
    return {
      id: `class-${c.grade}`, slug: `class-${c.grade}`, title: c.title, subtitle: c.tagline, summary: c.description,
      emoji: m.emoji, color: m.color, audience: m.age, duration: "Full academic year", format: `${c.lab_name} in the browser`,
      price_paise: c.price_paise, price_note: "per student · academic year", grade: c.grade,
      highlights: [...m.skills, `${c.lab_name} in the browser`, "Lesson plan & progress tracking", "Work saved to your account"],
      outcomes: [], requirements: ["Laptop or desktop with a webcam", "Chrome or Edge"], modules: [], faqs: [],
      cta_label: "", is_published: c.is_active, sort_order: c.grade,
      start_date: null, end_date: null, delivery_modes: [],
    };
  });
}

function normalise(row: Record<string, unknown>): CatalogCourse {
  const arr = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
  return {
    ...(row as CatalogCourse),
    grade: isGrade(row.grade) ? (Number(row.grade) as Grade) : null,
    highlights: arr(row.highlights), outcomes: arr(row.outcomes), requirements: arr(row.requirements),
    modules: Array.isArray(row.modules) ? (row.modules as CatalogCourse["modules"]) : [],
    faqs: Array.isArray(row.faqs) ? (row.faqs as CatalogCourse["faqs"]) : [],
    start_date: (row.start_date as string) ?? null, end_date: (row.end_date as string) ?? null,
    delivery_modes: arr(row.delivery_modes).filter((m): m is Delivery => m in DELIVERY),
  };
}

/** Class-linked courses always show the live class price (the `courses` table is what checkout charges). */
async function withClassPrices(list: CatalogCourse[]) {
  if (!list.some((c) => c.grade)) return list;
  const classes = await getCourses();
  return list.map((c) => {
    const k = c.grade ? classes.find((x) => x.grade === c.grade) : null;
    return k ? { ...c, price_paise: k.price_paise } : c;
  });
}

/** Published courses for the public pages, in display order. */
export const getCatalog = cache(async (): Promise<CatalogCourse[]> => {
  if (!env.isConfigured()) return fallbackCatalog().filter((c) => c.is_published);
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("catalog_courses").select("*").eq("is_published", true)
      .order("sort_order").order("title");
    if (error) throw error;                       // e.g. the migration has not been run yet
    return withClassPrices((data ?? []).map(normalise));
  } catch {
    return fallbackCatalog().filter((c) => c.is_published);
  }
});

/**
 * One course by its address. Drafts are returned only when `includeDrafts` is set
 * (the caller must have checked that the viewer is an admin).
 */
export async function getCatalogCourse(slug: string, includeDrafts = false): Promise<CatalogCourse | null> {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  if (!env.isConfigured()) return fallbackCatalog().find((c) => c.slug === slug && (c.is_published || includeDrafts)) ?? null;
  try {
    const db = includeDrafts ? createAdminClient() : await createClient();
    const { data, error } = await db.from("catalog_courses").select("*").eq("slug", slug).maybeSingle();
    if (error) throw error;
    if (!data || (!data.is_published && !includeDrafts)) return null;
    return (await withClassPrices([normalise(data)]))[0];
  } catch {
    return fallbackCatalog().find((c) => c.slug === slug && c.is_published) ?? null;
  }
}

/** One course by id, drafts included. Only for admin pages (the caller must have checked the role). */
export async function getCourseForAdmin(id: string): Promise<CatalogCourse | null> {
  const { data } = await createAdminClient().from("catalog_courses").select("*").eq("id", id).maybeSingle();
  return data ? (await withClassPrices([normalise(data)]))[0] : null;
}

/** The page address for a class lab ("/courses/class-5" unless an admin renamed it). */
export async function classCourseSlug(grade: Grade): Promise<string> {
  const all = await getCatalog();
  return all.find((c) => c.grade === grade)?.slug ?? `class-${grade}`;
}

/** Courses (without a class lab) this user has bought. */
export async function getMyCourseIds(userId: string): Promise<Set<string>> {
  if (!env.isConfigured()) return new Set();
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("course_enrolments").select("course_id").eq("user_id", userId);
    if (error) throw error;
    return new Set((data ?? []).map((r) => r.course_id as string));
  } catch {
    return new Set();
  }
}
