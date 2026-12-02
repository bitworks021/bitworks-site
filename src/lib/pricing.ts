import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Grade } from "@/lib/config";

export type Quote = {
  grade: Grade; title: string; listPrice: number; discount: number; amount: number;
  coupon: string | null; couponError: string | null;
};

export type CourseQuote = Omit<Quote, "grade"> & { courseId: string };

type CouponResult = { coupon: string | null; discount: number; couponError: string | null };

/**
 * Checks a coupon code. `grade` is the class being bought, or null for a course
 * without a class lab (those accept only coupons that are not tied to a class).
 */
async function applyCoupon(input: string | null | undefined, listPrice: number, grade: Grade | null): Promise<CouponResult> {
  const code = (input ?? "").trim().toUpperCase();
  if (!code) return { coupon: null, discount: 0, couponError: null };
  const { data: c } = await createAdminClient().from("coupons").select("*").eq("code", code).maybeSingle();
  const today = new Date().toISOString().slice(0, 10);
  let couponError: string | null = null;
  if (!c || !c.active) couponError = "This coupon code is not valid.";
  else if (c.valid_until && c.valid_until < today) couponError = "This coupon has expired.";
  else if (c.grade && c.grade !== grade) couponError = `This coupon is only for Class ${c.grade}.`;
  else if (c.max_uses && c.used_count >= c.max_uses) couponError = "This coupon has been fully used.";
  if (couponError) return { coupon: null, discount: 0, couponError };
  return { coupon: code, discount: Math.round((listPrice * c.percent_off) / 100), couponError: null };
}

/** Works out the price for a class, applying a coupon if it is valid. Server only. */
export async function quote(grade: Grade, couponInput?: string | null): Promise<Quote | null> {
  const { data: course } = await createAdminClient().from("courses").select("title, price_paise, is_active").eq("grade", grade).maybeSingle();
  if (!course || !course.is_active) return null;
  const c = await applyCoupon(couponInput, course.price_paise, grade);
  return { grade, title: course.title, listPrice: course.price_paise, amount: Math.max(0, course.price_paise - c.discount), ...c };
}

/** Price for a catalog course without a class lab (published courses only). Server only. */
export async function quoteCourse(courseId: string, couponInput?: string | null): Promise<CourseQuote | null> {
  const { data: course } = await createAdminClient().from("catalog_courses")
    .select("id, title, price_paise, is_published, grade").eq("id", courseId).maybeSingle();
  if (!course || !course.is_published || course.grade) return null;
  const c = await applyCoupon(couponInput, course.price_paise, null);
  return { courseId: course.id, title: course.title, listPrice: course.price_paise, amount: Math.max(0, course.price_paise - c.discount), ...c };
}
