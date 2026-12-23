import "server-only";
import { canAccessGrade, type Viewer } from "@/lib/auth";
import { getMyCourseIds, type CatalogCourse } from "@/lib/catalog";
import { env } from "@/lib/env";
import { OPENING_SOON, PAY_LATER, preview } from "@/lib/config";
import type { CourseStep } from "@/lib/page-builder/types";

/**
 * What the visitor can do next. Registering and paying are separate: a visitor registers (free) and
 * comes back to this course; a registered student pays; a student who paid opens the course.
 */
export async function nextStep(c: CatalogCourse, v: Viewer | null): Promise<CourseStep> {
  if (preview) return { primary: OPENING_SOON };
  const cta = c.cta_label || null;
  const here = encodeURIComponent(`/courses/${c.slug}`);
  const signIn = { href: `/login?next=${here}`, label: "Already registered? Sign in" };
  const payLater: CourseStep = { note: PAY_LATER, primary: { href: "/contact", label: "Contact us" } };
  const canPay = env.paymentsOpen() || !c.price_paise;
  if (c.grade) {
    const g = c.grade;
    if (!v) return { primary: { href: `/register?class=${g}&next=${here}`, label: cta ?? "Register free" }, secondary: signIn };
    if (v.role === "student") {
      if (!v.student) return { note: "This account has no student profile. Please contact support." };
      // A student may take several classes, not only the one they registered with.
      if (canAccessGrade(v, g).ok) return { enrolled: true, primary: { href: `/learn/${g}`, label: "Open this class" } };
      if (!canPay) return payLater;
      return { primary: { href: `/checkout/${g}`, label: cta ?? (v.student.grade === g ? "Enrol & pay" : `Add Class ${g} & pay`) } };
    }
    // Admins open every class without paying; teachers open the classes assigned to them.
    if (canAccessGrade(v, g).ok) {
      return { note: v.role === "admin" ? "Admin access: you can open this class without paying." : "You teach this class.", primary: { href: `/learn/${g}`, label: "Open this class" } };
    }
    return { note: "Students enrol from their own account." };
  }
  const lessons = { href: `/learn/course/${c.slug}`, label: "Open the course" };
  const checkout = `/courses/${c.slug}/checkout`;
  if (!v) return { primary: { href: `/register?next=${here}`, label: cta ?? "Register free" }, secondary: signIn };
  if (v.role === "admin") return { note: "Admin access: you have access to every course without paying.", primary: lessons };
  if (v.role !== "student" || !v.student) return { note: "Students enrol from their own account." };
  if ((await getMyCourseIds(v.id)).has(c.id)) return { enrolled: true, primary: lessons };
  if (!canPay) return payLater;
  return { primary: { href: checkout, label: cta ?? (c.price_paise ? "Enrol & pay" : "Enrol for free") } };
}
