import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, Lock } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { getCatalogCourse, getMyCourseIds } from "@/lib/catalog";
import { courseDates, deliveryText } from "@/lib/config";
import { nextStep } from "@/lib/course-step";
import { getMaterials } from "@/lib/materials";
import { CourseMaterials } from "@/components/course-materials";
import { Alert, LinkButton } from "@/components/ui";

export const metadata: Metadata = { title: "My course" };

/** The lessons of a course without a class lab. Only for students who paid (or were given access) and admins. */
export default async function CourseLessonsPage({ params }: PageProps<"/learn/course/[slug]">) {
  const { slug } = await params;
  const v = await requireViewer(`/learn/course/${slug}`);
  // Include unpublished courses: a student who paid keeps the course after it is taken off sale.
  const c = await getCatalogCourse(slug, true);
  if (!c) notFound();
  if (c.grade) redirect(`/learn/${c.grade}`);
  const open = v.role === "admin" || (await getMyCourseIds(v.id)).has(c.id);

  if (!open) {
    if (!c.is_published) notFound();
    const step = await nextStep(c, v);
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <Lock className="mx-auto size-10 text-ink-3" aria-hidden />
        <h1 className="mt-5 text-3xl font-bold">{c.title} opens after payment</h1>
        <p className="mt-3 text-ink-2">{step.note ?? "Pay for the course once, and its lessons open here straight away."}</p>
        {step.primary && <LinkButton href={step.primary.href} size="lg" className="mt-6">{step.primary.label} <ArrowRight className="size-4" /></LinkButton>}
        <p className="mt-4"><Link href={`/courses/${c.slug}`} className="font-semibold text-brand hover:underline">About this course</Link></p>
      </div>
    );
  }

  const items = await getMaterials(c.id);
  const facts = [courseDates(c), c.duration, deliveryText(c)].filter(Boolean);
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <Link href={v.role === "admin" ? `/admin/courses/${c.id}` : "/dashboard"} className="font-semibold text-brand hover:underline">← {v.role === "admin" ? "Edit the course" : "Dashboard"}</Link>
      <h1 className="mt-4 text-4xl font-extrabold">{c.title}</h1>
      {facts.length > 0 && <p className="mt-2 text-lg text-ink-2">{facts.join(" · ")}</p>}
      <div className="mt-8">
        {items.length ? <CourseMaterials items={items} /> : <Alert title="You are enrolled">The lessons will appear here when your teacher adds them.</Alert>}
      </div>
    </div>
  );
}
