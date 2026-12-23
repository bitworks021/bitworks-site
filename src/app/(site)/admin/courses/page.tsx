import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, LayoutTemplate, Pencil, Plus } from "lucide-react";
import { adminDb } from "@/lib/admin-db";
import { formatINR } from "@/lib/config";
import { Alert, Badge, Button, Card, LinkButton } from "@/components/ui";
import { setCoursePublished } from "./actions";

export const metadata: Metadata = { title: "Courses" };

export default async function AdminCoursesPage({ searchParams }: PageProps<"/admin/courses">) {
  const sp = await searchParams;
  const db = await adminDb();
  const [{ data: courses, error }, { data: classes }, { data: enrolled }] = await Promise.all([
    db.from("catalog_courses").select("id, slug, title, emoji, color, price_paise, grade, is_published, sort_order").order("sort_order").order("title"),
    db.from("courses").select("grade, price_paise"),
    db.from("course_enrolments").select("course_id"),
  ]);
  const counts = new Map<string, number>();
  (enrolled ?? []).forEach((r) => counts.set(r.course_id, (counts.get(r.course_id) ?? 0) + 1));
  const classPrice = (g: number) => classes?.find((c) => c.grade === g)?.price_paise;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Courses</h1>
          <p className="mt-1 text-ink-2">Create courses and edit the page students see when they open a course.</p>
        </div>
        <LinkButton href="/admin/courses/new"><Plus className="size-4" /> New course</LinkButton>
      </div>
      {sp.deleted && <div className="mt-4"><Alert tone="ok">The course was deleted.</Alert></div>}

      {error ? (
        <div className="mt-6">
          <Alert tone="warn" title="The course catalog is not set up yet">
            Run <code>supabase/migrations/20261130120000_course_catalog.sql</code> in the Supabase SQL editor, then reload this page.
            It adds the course tables and creates pages for Classes 3–8.
          </Alert>
        </div>
      ) : (
        <Card className="mt-6 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-sunk text-left text-ink-3">
              <tr>
                <th className="px-4 py-3 font-medium">Course</th><th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Price</th><th className="px-4 py-3 font-medium">Enrolled</th>
                <th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(courses ?? []).map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3">
                    <Link href={`/admin/courses/${c.id}`} className="flex items-center gap-3 font-semibold hover:text-brand">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl text-lg" style={{ background: `color-mix(in oklab, ${c.color} 16%, transparent)` }} aria-hidden>{c.emoji}</span>
                      <span>{c.title}<span className="block text-xs font-normal text-ink-3">/courses/{c.slug}</span></span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink-2">{c.grade ? `Class ${c.grade} lab` : "Course"}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{(() => { const p = c.grade ? classPrice(c.grade) ?? c.price_paise : c.price_paise; return p ? formatINR(p) : "Free"; })()}</td>
                  <td className="px-4 py-3 text-ink-2">{c.grade ? <Link href="/admin/students" className="hover:text-brand">see Students</Link> : counts.get(c.id) ?? 0}</td>
                  <td className="px-4 py-3">{c.is_published ? <Badge color="var(--ok)">Published</Badge> : <Badge color="var(--ink-3)">Draft</Badge>}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <form action={setCoursePublished}>
                        <input type="hidden" name="id" value={c.id} /><input type="hidden" name="publish" value={c.is_published ? "0" : "1"} />
                        <Button variant="ghost" size="sm">{c.is_published ? "Unpublish" : "Publish"}</Button>
                      </form>
                      <Link href={`/admin/courses/${c.id}`} className="grid size-9 place-items-center rounded-xl text-ink-2 hover:bg-sunk hover:text-ink" aria-label={`Edit ${c.title}`}><Pencil className="size-4" /></Link>
                      <Link href={`/admin/pages/new?course=${c.id}`} className="grid size-9 place-items-center rounded-xl text-ink-2 hover:bg-sunk hover:text-ink" aria-label={`Design the page of ${c.title}`} title="Design the page"><LayoutTemplate className="size-4" /></Link>
                      <Link href={`/courses/${c.slug}`} target="_blank" className="grid size-9 place-items-center rounded-xl text-ink-2 hover:bg-sunk hover:text-ink" aria-label={`View ${c.title}`}><ExternalLink className="size-4" /></Link>
                    </div>
                  </td>
                </tr>
              ))}
              {!courses?.length && <tr><td colSpan={6} className="px-4 py-10 text-center text-ink-3">No courses yet. Create the first one.</td></tr>}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
