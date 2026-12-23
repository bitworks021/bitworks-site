import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { adminDb } from "@/lib/admin-db";
import { CourseEditor } from "../course-editor";

export const metadata: Metadata = { title: "New course" };

export default async function NewCoursePage() {
  const db = await adminDb();
  const { data } = await db.from("catalog_courses").select("grade").not("grade", "is", null);
  return (
    <div>
      <Link href="/admin/courses" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"><ArrowLeft className="size-4" /> Courses</Link>
      <h1 className="mt-3 text-3xl font-bold">New course</h1>
      <p className="mb-6 mt-1 text-ink-2">Fill in the page. It stays a draft until you tick “Published”.</p>
      <CourseEditor
        takenGrades={(data ?? []).map((r) => r.grade as number)}
        enrolments={0}
        course={{
          slug: "", title: "", subtitle: "", summary: "", emoji: "📘", color: "#1740e0", audience: "", duration: "", format: "",
          price: 0, price_note: "per student", grade: "", highlights: "", outcomes: "", requirements: "", modules: "", faqs: "",
          cta_label: "", sort_order: 100, is_published: false, start_date: "", end_date: "", delivery_modes: [],
        }}
      />
    </div>
  );
}
