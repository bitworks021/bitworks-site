import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CalendarDays, Check, CheckCircle2, Clock, Monitor, Pencil, Users } from "lucide-react";
import { getViewer, canAccessGrade, type Viewer } from "@/lib/auth";
import { getCatalogCourse, getMyCourseIds, type CatalogCourse } from "@/lib/catalog";
import { getCurriculum } from "@/lib/courses";
import { formatINR, STRANDS } from "@/lib/config";
import { academicYear } from "@/lib/academic-year";
import { SyllabusUnits } from "@/components/syllabus";
import { Alert, buttonClass, LinkButton } from "@/components/ui";

async function load(slug: string) {
  const viewer = await getViewer();
  const isAdmin = viewer?.role === "admin";
  const course = await getCatalogCourse(slug, isAdmin);     // admins can preview drafts
  return { viewer, isAdmin, course };
}

export async function generateMetadata({ params }: PageProps<"/courses/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCatalogCourse(slug);
  return course ? { title: course.title, description: course.subtitle || course.summary.slice(0, 160) } : { title: "Course" };
}

/** What the visitor can do next: register, sign in, pay, open the lab, or nothing (already enrolled). */
async function nextStep(c: CatalogCourse, v: Viewer | null): Promise<{ primary?: { href: string; label: string }; secondary?: { href: string; label: string }; note?: string; enrolled?: boolean }> {
  const cta = c.cta_label || null;
  if (c.grade) {
    const g = c.grade;
    if (!v) return { primary: { href: `/register?class=${g}`, label: cta ?? `Register for Class ${g}` }, secondary: { href: `/login?next=/checkout/${g}`, label: "Already registered? Sign in" } };
    if (v.role === "student") {
      if (!v.student) return { note: "This account has no student profile. Please contact support." };
      // A student may take several classes, not only the one they registered with.
      if (canAccessGrade(v, g).ok) return { enrolled: true, primary: { href: `/learn/${g}`, label: "Open this class" } };
      return { primary: { href: `/checkout/${g}`, label: cta ?? (v.student.grade === g ? "Enrol & pay" : `Add Class ${g} & pay`) } };
    }
    // Admins open every class without paying; teachers open the classes assigned to them.
    if (canAccessGrade(v, g).ok) {
      return { note: v.role === "admin" ? "Admin access: you can open this class without paying." : "You teach this class.", primary: { href: `/learn/${g}`, label: "Open this class" } };
    }
    return { note: "Students enrol from their own account." };
  }
  const checkout = `/courses/${c.slug}/checkout`;
  if (!v) return { primary: { href: `/register?next=${encodeURIComponent(checkout)}`, label: cta ?? "Register & enrol" }, secondary: { href: `/login?next=${encodeURIComponent(checkout)}`, label: "Already registered? Sign in" } };
  if (v.role === "admin") return { note: "Admin access: you have access to every course without paying." };
  if (v.role !== "student" || !v.student) return { note: "Students enrol from their own account." };
  if ((await getMyCourseIds(v.id)).has(c.id)) return { enrolled: true };
  return { primary: { href: checkout, label: cta ?? (c.price_paise ? "Enrol & pay" : "Enrol for free") } };
}

export default async function CoursePage({ params }: PageProps<"/courses/[slug]">) {
  const { slug } = await params;
  const { viewer, isAdmin, course: c } = await load(slug);
  if (!c) notFound();
  const [step, cur] = await Promise.all([nextStep(c, viewer), c.grade ? getCurriculum(c.grade) : null]);
  const lessons = cur?.units.reduce((a, u) => a + u.lessons.length, 0) ?? 0;
  const facts = [
    c.audience && { icon: Users, text: c.audience },
    c.duration && { icon: Clock, text: c.duration },
    c.format && { icon: Monitor, text: c.format },
    c.grade && { icon: CalendarDays, text: `Academic year ${academicYear().label}` },
  ].filter(Boolean) as { icon: typeof Users; text: string }[];
  const highlights = c.grade && lessons ? [`${lessons} guided lessons + capstone project`, ...c.highlights] : c.highlights;

  return (
    <>
      {isAdmin && (
        <div className="border-b border-line bg-sunk">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-2.5 text-sm sm:px-6">
            {!c.is_published && <span className="rounded-full bg-warn/15 px-2.5 py-0.5 font-semibold text-warn">Draft · only admins can see this page</span>}
            {/^[0-9a-f-]{36}$/.test(c.id) && <Link href={`/admin/courses/${c.id}`} className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"><Pencil className="size-4" /> Edit this page</Link>}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------ hero + price */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="absolute inset-0 opacity-60" style={{ background: `radial-gradient(60% 80% at 10% 0%, color-mix(in oklab, ${c.color} 30%, transparent), transparent)` }} aria-hidden />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_380px]">
          <div>
            <span className="text-5xl" aria-hidden>{c.emoji}</span>
            <h1 className="mt-4 text-4xl font-extrabold sm:text-5xl">{c.title}</h1>
            {c.subtitle && <p className="mt-3 text-xl font-semibold" style={{ color: c.color }}>{c.subtitle}</p>}
            {c.summary && <p className="mt-4 max-w-2xl whitespace-pre-line text-lg text-ink-2">{c.summary}</p>}
            {facts.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-2">
                {facts.map((f) => <li key={f.text} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-elev px-3 py-1.5 text-sm"><f.icon className="size-4 text-ink-3" /> {f.text}</li>)}
              </ul>
            )}
            {cur?.bigQuestion && <p className="mt-6 max-w-2xl rounded-2xl border-l-4 bg-elev p-4 italic" style={{ borderColor: c.color }}>Big question: “{cur.bigQuestion}”</p>}
          </div>

          <aside className="card h-fit p-6 lg:sticky lg:top-24" aria-label="Price and enrolment">
            <div className="-mx-6 -mt-6 mb-6 h-1.5 rounded-t-[18px]" style={{ background: c.color }} aria-hidden />
            <p className="font-display text-4xl font-extrabold">{c.price_paise ? formatINR(c.price_paise) : "Free"}</p>
            {c.price_note && c.price_paise > 0 && <p className="text-sm text-ink-3">{c.price_note}</p>}
            {highlights.length > 0 && (
              <ul className="my-5 space-y-2 text-sm">
                {highlights.map((h) => <li key={h} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-ok" /> {h}</li>)}
              </ul>
            )}
            {c.requirements.length > 0 && (
              <ul className="mb-5 space-y-2 border-t border-line pt-4 text-sm text-ink-2">
                {c.requirements.map((r) => <li key={r} className="flex gap-2"><Monitor className="mt-0.5 size-4 shrink-0 text-ink-3" /> {r}</li>)}
              </ul>
            )}
            {step.enrolled && <p className="mb-3 flex items-center gap-2 rounded-xl bg-ok/10 px-3 py-2 text-sm font-semibold text-ok"><CheckCircle2 className="size-4" /> You are enrolled in this course</p>}
            {step.note && <Alert tone="info">{step.note}</Alert>}
            {step.primary && <LinkButton href={step.primary.href} className="w-full">{step.primary.label} <ArrowRight className="size-4" /></LinkButton>}
            {step.secondary && <Link href={step.secondary.href} className={buttonClass("ghost", "sm", "mt-2 w-full")}>{step.secondary.label}</Link>}
            {c.price_paise > 0 && !step.enrolled && <p className="mt-4 text-center text-xs text-ink-3">Secure payment by Razorpay · UPI, cards, net banking</p>}
          </aside>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-16 px-4 py-16 sm:px-6">
        {/* ------------------------------------------------------------ outcomes */}
        {(c.outcomes.length > 0 || (cur && cur.outcomes.length > 0)) && (
          <section>
            <h2 className="text-2xl font-bold">What students will be able to do</h2>
            <ul className="mt-6 grid gap-3 md:grid-cols-2">
              {c.outcomes.length > 0
                ? c.outcomes.map((o) => <li key={o} className="card flex gap-3 p-4 text-sm"><CheckCircle2 className="size-5 shrink-0" style={{ color: c.color }} /> {o}</li>)
                : cur!.outcomes.map((o, i) => (
                  <li key={i} className="card flex gap-3 p-4">
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg text-xs font-bold text-white" style={{ background: STRANDS[o.strand].color }} title={STRANDS[o.strand].name}>{o.strand}</span>
                    <span className="text-sm">{o.text.replace(/`/g, "")}</span>
                  </li>
                ))}
            </ul>
          </section>
        )}

        {/* ------------------------------------------------------------ course plan */}
        {c.modules.length > 0 && (
          <section>
            <h2 className="text-2xl font-bold">Course plan</h2>
            <ol className="mt-6 space-y-3">
              {c.modules.map((m, i) => (
                <li key={i} className="card flex gap-4 p-5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl font-bold text-white" style={{ background: c.color }}>{i + 1}</span>
                  <div><h3 className="font-bold">{m.title}</h3>{m.description && <p className="mt-1 text-sm text-ink-2">{m.description}</p>}</div>
                </li>
              ))}
            </ol>
          </section>
        )}
        {c.grade && cur && (
          <section>
            <h2 className="mb-6 text-2xl font-bold">{c.modules.length ? "Full lesson plan" : "Lesson plan"}</h2>
            <SyllabusUnits curriculum={cur} color={c.color} />
          </section>
        )}

        {/* ------------------------------------------------------------ faq */}
        {c.faqs.length > 0 && (
          <section className="mx-auto max-w-3xl">
            <h2 className="text-center text-2xl font-bold">Questions about this course</h2>
            <div className="mt-6 space-y-3">
              {c.faqs.map((f) => (
                <details key={f.q} className="group card p-5 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                    {f.q}<span className="grid size-7 shrink-0 place-items-center rounded-full bg-sunk transition group-open:rotate-45" aria-hidden>+</span>
                  </summary>
                  <p className="mt-3 whitespace-pre-line text-ink-2">{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        {/* ------------------------------------------------------------ closing call to action */}
        {step.primary && !step.enrolled && (
          <section className="relative overflow-hidden rounded-[28px] p-8 text-white sm:p-12" style={{ background: `linear-gradient(120deg, ${c.color}, #5b4bff)` }}>
            <div className="dotgrid absolute inset-0 opacity-20" aria-hidden />
            <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div>
                <h2 className="text-3xl font-bold">Ready to join {c.title}?</h2>
                <p className="mt-2 text-white/85">{c.price_paise ? `${formatINR(c.price_paise)}${c.price_note ? ` ${c.price_note}` : ""}` : "Free to join"} · Register in a few minutes.</p>
              </div>
              <Link href={step.primary.href} className="inline-flex h-13 shrink-0 items-center gap-2 rounded-2xl bg-white px-7 font-semibold text-[#14132b] transition hover:scale-[1.03]">
                {step.primary.label} <ArrowRight className="size-4" />
              </Link>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
