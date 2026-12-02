import Link from "next/link";
import { ArrowRight, Check, GraduationCap, Sparkles } from "lucide-react";
import { HandDemo } from "@/components/hand-demo";
import { StrandExplorer } from "@/components/strand-explorer";
import { Reveal } from "@/components/reveal";
import { LinkButton } from "@/components/ui";
import { getCatalog } from "@/lib/catalog";
import { CourseCard } from "@/components/course-card";
import { site } from "@/lib/config";
import { academicYear } from "@/lib/academic-year";

export default async function Home() {
  const courses = await getCatalog();
  const ay = academicYear();
  return (
    <>
      {/* ------------------------------------------------------------ hero */}
      <section className="relative overflow-hidden">
        <div className="mesh absolute inset-0" aria-hidden />
        <div className="dotgrid absolute inset-0 opacity-50 [mask-image:radial-gradient(70%_60%_at_50%_30%,#000,transparent)]" aria-hidden />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-elev/70 px-3 py-1 text-sm font-medium text-ink-2 backdrop-blur">
              <Sparkles className="size-4 text-accent" /> New for {ay.label}: Responsible AI & GenAI units
            </span>
            <h1 className="mt-6 text-5xl font-extrabold leading-[1.02] sm:text-6xl lg:text-7xl">
              Kids don&apos;t just use AI.<br /><span className="grad-text">They build it.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-2">
              Hands-on AI courses for <strong className="text-ink">Classes 4–8</strong>. Students teach computers to see faces, hands and words, test them like scientists, and learn when AI should <em>not</em> be trusted. Most labs run right in the browser.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href="/register" size="lg">Enrol a student <ArrowRight className="size-4" /></LinkButton>
              <LinkButton href="/courses" size="lg" variant="secondary">Explore courses</LinkButton>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-2">
              {["Works in Chrome or Edge", "Camera video never uploaded", "Parent-verified accounts", "UPI, cards & net banking"].map((t) => (
                <li key={t} className="flex items-center gap-1.5"><Check className="size-4 text-ok" /> {t}</li>
              ))}
            </ul>
          </div>
          <Reveal><HandDemo /></Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------ stats */}
      <section aria-label="At a glance" className="border-y border-line bg-elev">
        <dl className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 md:grid-cols-4">
          {[["5", "classes, one path"], ["320+", "hands-on experiments"], ["4", "learning strands"], ["4", "labs right in the browser"]].map(([n, l]) => (
            <div key={l} className="text-center">
              <dt className="sr-only">{l}</dt>
              <dd><span className="block font-display text-4xl font-extrabold grad-text">{n}</span><span className="text-sm text-ink-2">{l}</span></dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ------------------------------------------------------------ courses */}
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <Reveal className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand">Our courses</p>
            <h2 className="mt-2 max-w-2xl text-4xl font-bold sm:text-5xl">From blocks to building neural networks</h2>
            <p className="mt-4 max-w-2xl text-ink-2">Open a course to see what students learn, what it costs and how to enrol.</p>
          </div>
          <LinkButton href="/courses" variant="secondary">See all courses <ArrowRight className="size-4" /></LinkButton>
        </Reveal>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {courses.slice(0, 6).map((c, i) => <Reveal key={c.id} delay={i * 0.06}><CourseCard course={c} /></Reveal>)}
        </div>
      </section>

      {/* ------------------------------------------------------------ strands */}
      <section className="bg-elev py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand">Spiral curriculum</p>
            <h2 className="mt-2 max-w-2xl text-4xl font-bold">Four strands that grow every year</h2>
            <p className="mt-4 max-w-2xl text-ink-2">Pick a strand to see how it deepens from Class 4 to Class 8. Nothing is repeated without going further.</p>
          </Reveal>
          <div className="mt-12"><StrandExplorer /></div>
        </div>
      </section>

      {/* ------------------------------------------------------------ cta */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#5b4bff] via-[#8b5cf6] to-[#ff6b4a] p-10 text-white sm:p-14">
          <div className="dotgrid absolute inset-0 opacity-20" aria-hidden />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="text-3xl font-bold sm:text-4xl">Ready to build some AI?</h2>
              <p className="mt-2 text-white/85">Register in 3 minutes. Start learning today.</p>
            </div>
            <Link href="/register" className="inline-flex h-13 items-center gap-2 rounded-2xl bg-white px-7 font-semibold text-[#14132b] transition hover:scale-[1.03]">
              <GraduationCap className="size-5" /> Enrol with {site.short}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
