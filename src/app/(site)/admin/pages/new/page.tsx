import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { adminDb } from "@/lib/admin-db";
import { BUILT_IN } from "@/lib/page-builder/templates";
import { Alert } from "@/components/ui";
import { NewPageForm } from "./new-page-form";

export const metadata: Metadata = { title: "New page" };

/** Choose a template. With ?course=<id> it is the page of that course (or opens the one it already has). */
export default async function NewPagePage({ searchParams }: PageProps<"/admin/pages/new">) {
  const { course: courseId } = await searchParams;
  const db = await adminDb();
  let course: { id: string; title: string } | null = null;
  if (courseId !== undefined) {
    if (typeof courseId !== "string" || !/^[0-9a-f-]{36}$/.test(courseId)) notFound();
    const [{ data: c }, { data: existing }] = await Promise.all([
      db.from("catalog_courses").select("id, title").eq("id", courseId).maybeSingle(),
      db.from("site_pages").select("id").eq("course_id", courseId).maybeSingle(),
    ]);
    if (existing) redirect(`/admin/design/${existing.id}`);
    if (!c) notFound();
    course = c;
  }
  const { data: saved, error } = await db.from("page_templates").select("id, name, description").order("name");
  const kind = course ? "course" : "page";
  const templates = [
    ...BUILT_IN.filter((t) => t.for === "both" || t.for === kind).map(({ id, name, description }) => ({ id, name, description })),
    ...(saved ?? []),
  ];

  return (
    <div>
      <Link href="/admin/pages" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"><ArrowLeft className="size-4" /> Pages</Link>
      <h1 className="mt-3 text-3xl font-bold">{course ? `Design the page of ${course.title}` : "New page"}</h1>
      <p className="mb-6 mt-1 text-ink-2">
        {course ? "Choose a template. It fills in this course’s name, dates, lesson plan and price for you." : "Give it a name and choose a template. Visitors see nothing until you publish it."}
      </p>
      {error ? (
        <Alert tone="warn" title="The page builder is not set up yet">
          Run <code>supabase/migrations/20261220090000_page_builder.sql</code> in the Supabase SQL editor, then reload this page.
        </Alert>
      ) : <NewPageForm course={course} templates={templates} />}
    </div>
  );
}
