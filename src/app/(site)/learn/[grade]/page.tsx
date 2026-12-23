import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, FlaskConical, Lock } from "lucide-react";
import { requireViewer, canAccessGrade } from "@/lib/auth";
import { classMeta, formatINR, isGrade, PAY_LATER, type Grade } from "@/lib/config";
import { getCourse, getCurriculum } from "@/lib/courses";
import { env } from "@/lib/env";
import { getClassMaterials } from "@/lib/materials";
import { CourseMaterials } from "@/components/course-materials";
import { createAdminClient } from "@/lib/supabase/admin";
import { LABS, labHref } from "@/lib/labs";
import { DownloadSteps } from "@/components/download-steps";
import { SyllabusUnits } from "@/components/syllabus";
import { Alert, buttonClass, Card, LinkButton, ProgressRing } from "@/components/ui";

export const metadata: Metadata = { title: "My class" };

/** Lesson numbers whose lab experiments the student has all opened. */
function doneLessons(units: { lessons: { n: string; experiments: string }[] }[], seen: Set<string>) {
  const done = new Set<string>();
  for (const u of units) for (const l of u.lessons) {
    const nums = (l.experiments.match(/\d+/g) ?? []).filter((x) => Number(x) <= 200);
    if (nums.length && nums.every((n) => seen.has(n))) done.add(l.n);
  }
  return done;
}

export default async function LearnPage({ params, searchParams }: PageProps<"/learn/[grade]">) {
  const { grade: g } = await params;
  const sp = await searchParams;
  if (!isGrade(g)) notFound();
  const grade = Number(g) as Grade;
  const v = await requireViewer(`/learn/${grade}`);
  const access = canAccessGrade(v, grade);
  const m = classMeta[grade];

  // Students can see any class's lesson plan and unlock it (a student may take several classes).
  // Teachers see only the classes assigned to them.
  if (access.reason === "other-class" || access.reason === "no-profile") {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-bad/10 text-bad"><Lock className="size-7" /></div>
        <h1 className="mt-5 text-2xl font-bold">This class isn&apos;t available to you</h1>
        <p className="mt-2 text-ink-2">{access.reason === "other-class" ? "Teachers can open the classes assigned to them. Ask an administrator to add this class." : "Your account has no student profile. Please contact support."}</p>
        <LinkButton href="/dashboard" className="mt-6">Go to my dashboard</LinkButton>
      </div>
    );
  }

  const [course, cur, materials] = await Promise.all([getCourse(grade), getCurriculum(grade), access.ok ? getClassMaterials(grade) : []]);
  const { data: prog } = access.ok && v.role !== "teacher"
    ? await createAdminClient().from("progress").select("item").eq("user_id", v.id).eq("grade", grade)
    : { data: [] as { item: string }[] };
  const seen = new Set((prog ?? []).map((p) => p.item));
  const done = cur ? doneLessons(cur.units, seen) : new Set<string>();
  const totalLessons = cur?.units.reduce((a, u) => a + u.lessons.length, 0) ?? 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {sp.locked === "unpaid" && <div className="mb-6"><Alert tone="warn" title="Pay for the class to open the lab">You can read the lesson plan below. The lab opens after payment.</Alert></div>}
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <p className="font-semibold" style={{ color: m.color }}>Class {grade} · {course?.lab_name}</p>
          <h1 className="mt-1 text-4xl font-extrabold">{course?.title.split("·")[1]?.trim()}</h1>
          {cur?.bigQuestion && <p className="mt-3 text-lg italic text-ink-2">“{cur.bigQuestion}”</p>}
          {materials.length > 0 && <section className="mt-8"><h2 className="mb-4 text-2xl font-bold">From your teacher</h2><CourseMaterials items={materials} /></section>}
          <div className="mt-8">{cur ? <SyllabusUnits curriculum={cur} color={m.color} done={done} /> : <Alert>The lesson plan is being prepared.</Alert>}</div>
          {cur?.extensions && (
            <Card className="mt-6 p-5">
              <h2 className="font-bold">Extension experiments</h2>
              <p className="mt-1 text-sm text-ink-2">For fast finishers and homework: {cur.extensions}</p>
            </Card>
          )}
        </div>
        <aside className="space-y-4 lg:sticky lg:top-24 lg:h-fit">
          <Card className="p-6 text-center">
            {access.ok ? (
              <>
                <ProgressRing value={totalLessons ? done.size / totalLessons : 0} size={110} stroke={10} color={m.color} label={<span className="text-lg">{done.size}/{totalLessons}</span>} />
                <p className="mt-3 text-sm text-ink-2">lessons complete · {seen.size} of {LABS[grade].total} experiments opened</p>
                <a href={labHref(grade)} className={buttonClass("primary", "lg", "mt-5 w-full")}>
                  <FlaskConical className="size-5" /> {LABS[grade].delivery === "download" ? "Download the lab" : "Open the lab"}
                </a>
                {v.role === "admin" && <p className="mt-3 text-xs text-ink-3">Admin access: every class is open without payment, and your work is saved.</p>}
                {v.role === "teacher" && <p className="mt-3 text-xs text-ink-3">Preview mode: work isn&apos;t saved for teacher accounts.</p>}
              </>
            ) : (
              <>
                <Lock className="mx-auto size-8 text-ink-3" />
                <p className="mt-3 font-semibold">Lab locked</p>
                <p className="mt-1 text-sm text-ink-2">{env.paymentsOpen() ? `Pay for Class ${grade} to open the lab and track progress.` : PAY_LATER}</p>
                {env.paymentsOpen() ? <LinkButton href={`/checkout/${grade}`} className="mt-5 w-full">Pay {course ? formatINR(course.price_paise) : ""} <ArrowRight className="size-4" /></LinkButton> : <LinkButton href="/contact" className="mt-5 w-full">Contact us</LinkButton>}
              </>
            )}
          </Card>
          {access.ok && LABS[grade].delivery === "download" && <DownloadSteps />}
          <Card className="p-5 text-sm text-ink-2">
            <p className="font-semibold text-ink">How progress works</p>
            <p className="mt-1">A lesson is ticked when you have opened all of its lab experiments. Your saved work follows you to any computer.</p>
            <Link href="/dashboard" className="mt-3 inline-block font-semibold text-brand hover:underline">← Dashboard</Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}
