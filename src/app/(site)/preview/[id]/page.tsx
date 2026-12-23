import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminDb } from "@/lib/admin-db";
import { getCourseForAdmin } from "@/lib/catalog";
import { openingStep } from "@/lib/page-builder/editor-step";
import { parsePage } from "@/lib/page-builder/validate";
import { PageView } from "@/components/page-view";

export const metadata: Metadata = { title: "Preview", robots: { index: false } };

/** The saved draft, drawn as visitors will see it. Admins only. */
export default async function PreviewPage({ params }: PageProps<"/preview/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await adminDb();
  const { data: page } = await db.from("site_pages").select("draft, course_id").eq("id", id).maybeSingle();
  const draft = page && parsePage(page.draft);
  if (!draft) notFound();
  const course = page.course_id ? await getCourseForAdmin(page.course_id) : null;
  return (
    <>
      <p className="border-b border-line bg-brand-soft px-4 py-2.5 text-center text-sm font-semibold">
        Preview of the saved draft. Visitors do not see it until you publish. <Link href={`/admin/design/${id}`} className="text-brand underline">Back to the editor</Link>
      </p>
      <PageView data={draft} course={course} step={course ? openingStep(course) : {}} />
    </>
  );
}
