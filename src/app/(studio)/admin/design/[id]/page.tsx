import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminDb } from "@/lib/admin-db";
import { getCourseForAdmin } from "@/lib/catalog";
import { openingStep } from "@/lib/page-builder/editor-step";
import { parsePage } from "@/lib/page-builder/validate";
import { pageMeta } from "@/components/page-view";
import { Studio } from "./studio";

export const metadata: Metadata = { title: "Page editor", robots: { index: false } };

/** The full-screen page editor. Admins only. */
export default async function DesignPage({ params }: PageProps<"/admin/design/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await adminDb();
  const { data: page } = await db.from("site_pages").select("id, slug, course_id, title, in_footer, draft, revision, published_revision").eq("id", id).maybeSingle();
  if (!page) notFound();
  const draft = parsePage(page.draft);
  if (!draft) throw new Error(`The draft of page ${id} cannot be read.`);
  const course = page.course_id ? await getCourseForAdmin(page.course_id) : null;
  const [meta, { data: others }] = await Promise.all([
    pageMeta(course, course ? openingStep(course) : {}),
    db.from("site_pages").select("slug, title").is("course_id", null).not("published", "is", null).order("title"),
  ]);
  const links = [
    { href: "/", label: "Home page" }, { href: "/courses", label: "All courses" }, { href: "/contact", label: "Contact us" }, { href: "/register", label: "Register" },
    ...meta.courses.map((c) => ({ href: `/courses/${c.slug}`, label: c.title })),
    ...(others ?? []).map((p) => ({ href: `/pages/${p.slug}`, label: String(p.title) })),
  ];
  return (
    <Studio
      page={{ id: page.id, slug: page.slug, inFooter: page.in_footer, revision: page.revision, publishedRevision: page.published_revision }}
      name={course?.title ?? page.title} course={course && { id: course.id, slug: course.slug }} draft={draft} meta={meta} links={links}
    />
  );
}
