import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, LayoutTemplate } from "lucide-react";
import { adminDb } from "@/lib/admin-db";
import { formatINR } from "@/lib/config";
import { formatDate } from "@/lib/academic-year";
import { Alert, Card, LinkButton } from "@/components/ui";
import { getMaterials } from "@/lib/materials";
import { CourseEditor } from "../course-editor";
import { MaterialsEditor } from "../materials-editor";

export const metadata: Metadata = { title: "Edit course" };

type Pair = { title?: string; description?: string; q?: string; a?: string };
const joinPairs = (v: unknown, a: "title" | "q", b: "description" | "a") =>
  (Array.isArray(v) ? (v as Pair[]) : []).map((p) => (p[b] ? `${p[a] ?? ""} | ${p[b]}` : p[a] ?? "")).join("\n");

export default async function EditCoursePage({ params, searchParams }: PageProps<"/admin/courses/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await adminDb();
  const { data: c } = await db.from("catalog_courses").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [{ data: taken }, { data: klass }, { data: enrolments }, materials] = await Promise.all([
    db.from("catalog_courses").select("grade").not("grade", "is", null).neq("id", id),
    c.grade ? db.from("courses").select("price_paise").eq("grade", c.grade).maybeSingle() : Promise.resolve({ data: null }),
    db.from("course_enrolments").select("id, created_at, source, user_id, course_orders(amount_paise)").eq("course_id", id).order("created_at", { ascending: false }).limit(200),
    getMaterials(id),
  ]);
  const ids = (enrolments ?? []).map((e) => e.user_id);
  const { data: students } = ids.length
    ? await db.from("students").select("user_id, first_name, last_name, grade, school_name, parent_email").in("user_id", ids)
    : { data: [] };
  const who = new Map((students ?? []).map((s) => [s.user_id, s]));
  const price = (klass?.price_paise ?? c.price_paise) / 100;

  return (
    <div>
      <Link href="/admin/courses" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"><ArrowLeft className="size-4" /> Courses</Link>
      <div className="mb-6 mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{c.emoji} {c.title}</h1>
          <p className="mt-1 text-ink-2">/courses/{c.slug}</p>
        </div>
        <LinkButton href={`/admin/pages/new?course=${c.id}`} variant="secondary"><LayoutTemplate className="size-4" /> Design the page</LinkButton>
      </div>
      {sp.created && <div className="mb-6"><Alert tone="ok" title="Course created">{c.is_published ? "The page is live. Use “Design the page” to change how it looks." : "It is a draft: tick “Published” and save when it is ready."}</Alert></div>}
      <CourseEditor
        takenGrades={(taken ?? []).map((r) => r.grade as number)}
        enrolments={enrolments?.length ?? 0}
        course={{
          id: c.id, slug: c.slug, title: c.title, subtitle: c.subtitle, summary: c.summary, emoji: c.emoji, color: c.color,
          audience: c.audience, duration: c.duration, format: c.format, price, price_note: c.price_note,
          grade: c.grade ? String(c.grade) : "", highlights: (c.highlights ?? []).join("\n"), outcomes: (c.outcomes ?? []).join("\n"),
          requirements: (c.requirements ?? []).join("\n"), modules: joinPairs(c.modules, "title", "description"), faqs: joinPairs(c.faqs, "q", "a"),
          cta_label: c.cta_label, sort_order: c.sort_order, is_published: c.is_published,
          start_date: c.start_date ?? "", end_date: c.end_date ?? "", delivery_modes: c.delivery_modes ?? [],
        }}
      />

      <Card className="mt-6 p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-xl font-bold">Lessons for paid students</h2>
          <Link href={c.grade ? `/learn/${c.grade}` : `/learn/course/${c.slug}`} className="font-semibold text-brand hover:underline">See the student page</Link>
        </div>
        <p className="mb-5 mt-1 text-sm text-ink-2">Videos, live class links and documents. Students see them only after payment, or when you give them access. Anyone who has a link can still share it, so set YouTube videos to “Unlisted” and limit who can open your documents.</p>
        <MaterialsEditor courseId={c.id} items={materials} />
      </Card>

      {!c.grade && (
        <Card className="mt-6 overflow-x-auto">
          <h2 className="px-6 pt-6 font-bold">Enrolled students ({enrolments?.length ?? 0})</h2>
          {enrolments?.length ? (
            <table className="mt-4 w-full text-sm">
              <thead className="bg-sunk text-left text-ink-3"><tr><th className="px-6 py-3 font-medium">Student</th><th className="px-4 py-3 font-medium">School</th><th className="px-4 py-3 font-medium">Paid</th><th className="px-4 py-3 font-medium">Enrolled on</th></tr></thead>
              <tbody className="divide-y divide-line">
                {enrolments.map((e) => {
                  const s = who.get(e.user_id);
                  const paid = (e.course_orders as unknown as { amount_paise: number } | null)?.amount_paise;
                  return (
                    <tr key={e.id}>
                      <td className="px-6 py-3"><Link href={`/admin/students/${e.user_id}`} className="font-semibold hover:text-brand">{s ? `${s.first_name} ${s.last_name}` : "Student"}</Link>{s && <span className="block text-xs text-ink-3">Class {s.grade} · {s.parent_email}</span>}</td>
                      <td className="px-4 py-3 text-ink-2">{s?.school_name ?? "—"}</td>
                      <td className="px-4 py-3">{paid ? formatINR(paid) : e.source === "admin" ? "Added by admin" : "Free / coupon"}</td>
                      <td className="px-4 py-3 text-ink-2">{formatDate(e.created_at.slice(0, 10))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : <p className="px-6 pb-6 pt-2 text-sm text-ink-3">No students yet.</p>}
        </Card>
      )}
    </div>
  );
}
