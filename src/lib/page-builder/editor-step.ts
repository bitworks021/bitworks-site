import type { CatalogCourse } from "@/lib/catalog";
import type { CourseStep } from "./types";

/** The enrol button as a new visitor sees it, for the editor and the preview (where an admin is signed in). */
export function openingStep(c: CatalogCourse): CourseStep {
  return {
    primary: { href: `/courses/${c.slug}`, label: c.cta_label || (c.grade ? `Register for Class ${c.grade}` : "Register & enrol") },
    secondary: { href: "/login", label: "Already registered? Sign in" },
  };
}
