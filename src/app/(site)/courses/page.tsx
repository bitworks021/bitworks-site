import type { Metadata } from "next";
import { getCatalog } from "@/lib/catalog";
import { OPENING_SOON, preview } from "@/lib/config";
import { CourseCard } from "@/components/course-card";
import { Reveal } from "@/components/reveal";

export const metadata: Metadata = {
  title: "AI and robotics courses for school children",
  description: "Hands-on AI and robotics courses for children in Classes 3 to 8. See what each course covers, who it is for and how it is taught.",
};

export default async function CoursesPage() {
  const courses = await getCatalog();
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
      <Reveal>
        <p className="text-sm font-semibold uppercase tracking-wider text-brand">Courses</p>
        <h1 className="mt-2 max-w-3xl text-4xl font-bold sm:text-5xl">Find the right AI or robotics course</h1>
        <p className="mt-4 max-w-2xl text-ink-2">
          {preview ? `Open a course to see what students learn and how it runs. ${OPENING_SOON.label}.` : "Open a course to see what students learn, how it runs and what it costs. Registration is free; a course opens once you pay for it."}
        </p>
      </Reveal>
      {courses.length ? (
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c, i) => <Reveal key={c.id} delay={Math.min(i, 8) * 0.05}><CourseCard course={c} /></Reveal>)}
        </div>
      ) : (
        <p className="mt-12 rounded-2xl bg-sunk p-8 text-center text-ink-2">New courses are coming soon. Please check back later.</p>
      )}
      {!preview && <p className="mt-10 text-center text-xs text-ink-3">Prices include applicable taxes. Payments by Razorpay: UPI, cards, net banking and wallets.</p>}
    </div>
  );
}
