import type { CatalogCourse } from "@/lib/catalog";
import type { Curriculum } from "@/lib/courses";

export type StepLink = { href: string; label: string };
/** What the visitor can do next on a course: register, pay, open the lab, or nothing (already enrolled). */
export type CourseStep = { primary?: StepLink; secondary?: StepLink; note?: string; enrolled?: boolean };

/** Live information the blocks read while they are drawn. It is never saved in the page. */
export type PageMeta = {
  course: CatalogCourse | null;
  step: CourseStep;
  curriculum: Curriculum | null;
  /** Published courses, for the course list and for prices on stand-alone pages. */
  courses: CatalogCourse[];
};

export type Picture = { src: string; alt: string };
export type Tone = "paper" | "white" | "sun" | "ink" | "blue";
export type ButtonKind = "enrol" | "link" | "none";
export type ButtonProps = { buttonKind: ButtonKind; buttonLabel: string; buttonHref: string };
export type Source = "course" | "own";

export type PageRoot = { title: string; description: string };

/** Plain JSON that the editor saves. */
export type PageItem = { type: string; props: { id: string } & Record<string, unknown> };
export type PageData = { root: { props: PageRoot }; content: PageItem[] };

export type PageTemplateInfo = { id: string; name: string; description: string };
