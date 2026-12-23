import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpen, CalendarClock, FlaskConical, Megaphone, Plus, Receipt, Rocket, Sparkles } from "lucide-react";
import { activeEnrolment, requireViewer } from "@/lib/auth";
import { schoolKey } from "@/lib/schools";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCourse } from "@/lib/courses";
import { classMeta, courseDates, formatINR, isGrade, PAY_LATER, type Grade } from "@/lib/config";
import { env } from "@/lib/env";
import type { CatalogCourse } from "@/lib/catalog";
import { LABS, labHref } from "@/lib/labs";
import { formatDate, purchaseYear } from "@/lib/academic-year";
import { Alert, buttonClass, Card, LinkButton, ProgressRing } from "@/components/ui";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const sp = await searchParams;
  const v = await requireViewer("/dashboard");
  if (v.role === "admin") redirect("/admin");
  if (v.role === "teacher") redirect("/teacher");

  if (!v.student) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <Alert tone="warn" title="Your account has no student profile">
          This account was created without student details. If you are a teacher, ask an administrator to give you teacher access. Otherwise, contact support.
        </Alert>
      </div>
    );
  }

  // A student can take several classes. Show the one picked with ?class=N, else the first class they
  // can open (their home class first), else their home class (to unlock it).
  const s = v.student;
  const myGrades = [...new Set<Grade>([...v.activeGrades, ...v.enrolments.map((e) => e.grade), s.grade])].sort();
  const picked = typeof sp.class === "string" && isGrade(sp.class) ? (Number(sp.class) as Grade) : null;
  const grade: Grade = picked ?? (v.activeGrades.includes(s.grade) ? s.grade : v.activeGrades[0] ?? s.grade);
  const m = classMeta[grade];
  const enrolment = activeEnrolment(v, grade);
  const supabase = await createClient();
  const [course, { count }, { data: annAll }, { data: orders }, { data: myCourses }, { data: courseOrders }] = await Promise.all([
    getCourse(grade),
    createAdminClient().from("progress").select("item", { count: "exact", head: true }).eq("user_id", v.id).eq("grade", grade),
    // Announcements for everyone and for each class this student has (fetched on the server for exactly those classes),
    // then kept only if they are for every school or for this student's school.
    createAdminClient().from("announcements").select("id, title, body, created_at, pinned, grade, school_key")
      .or(`grade.is.null,grade.in.(${myGrades.join(",")})`).order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(40),
    supabase.from("orders").select("id, grade, amount_paise, paid_at").eq("user_id", v.id).eq("status", "paid").order("paid_at", { ascending: false }).limit(10),
    // Catalog courses (not class labs) this student has bought. Empty until the course-catalog migration has run.
    // Read on the server so a course stays here after it is taken off sale.
    createAdminClient().from("course_enrolments").select("id, created_at, catalog_courses(*)").eq("user_id", v.id).order("created_at", { ascending: false }),
    createAdminClient().from("course_orders").select("id, amount_paise, paid_at, catalog_courses(title)").eq("user_id", v.id).eq("status", "paid").order("paid_at", { ascending: false }).limit(10),
  ]);
  const ann = (annAll ?? []).filter((a) => !a.school_key || a.school_key === schoolKey(s.school_name)).slice(0, 5);
  const enrolledCourses = (myCourses ?? []).flatMap((r) => {
    const cc = r.catalog_courses as unknown as CatalogCourse | null;
    return cc ? [{ ...cc, id: r.id as string }] : [];
  });
  const payments = [
    ...(orders ?? []).map((o) => ({ id: o.id as string, name: `Class ${o.grade}`, amount: o.amount_paise as number, on: o.paid_at as string | null, receipt: `/receipts/${o.id}` as string | null })),
    ...(courseOrders ?? []).map((o) => ({ id: o.id as string, name: (o.catalog_courses as unknown as { title: string } | null)?.title ?? "Course", amount: o.amount_paise as number, on: o.paid_at as string | null, receipt: null })),
  ].sort((a, b) => (b.on ?? "").localeCompare(a.on ?? ""));
  const canPay = env.paymentsOpen();
  const done = count ?? 0, total = LABS[grade].total;
  const hour = new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" });
  const greet = Number(hour) < 12 ? "Good morning" : Number(hour) < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="space-y-3">
        {sp.welcome && <Alert tone="ok" title="You are registered">Your account is ready. Choose a course now or later; each one opens once you pay for it.</Alert>}
        {sp.enrolled && <Alert tone="ok" title="You are enrolled 🎉">Your enrolment is confirmed. Open the course under <em>My courses</em> below.</Alert>}
        {sp.paid && <Alert tone="ok" title="Payment successful">Class {grade} is open{enrolment ? ` for ${enrolment.academic_year}` : ""}. Have fun building AI!</Alert>}
        {sp.password && <Alert tone="ok">Your password was changed.</Alert>}
        {sp.denied && <Alert tone="warn">That page is only for teachers or administrators.</Alert>}
      </div>

      {/* class switcher: every class on this account, plus a way to add another */}
      <nav aria-label="My classes" className="mt-6 flex flex-wrap items-center gap-2">
        {myGrades.map((g) => {
          const on = g === grade, unlocked = v.activeGrades.includes(g);
          return (
            <Link key={g} href={`/dashboard?class=${g}`} aria-current={on ? "page" : undefined}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${on ? "border-transparent text-white" : "border-line bg-elev text-ink-2 hover:border-line-2 hover:text-ink"}`}
              style={on ? { background: classMeta[g].color } : undefined}>
              <span aria-hidden>{classMeta[g].emoji}</span> Class {g}{!unlocked && <span className={on ? "text-white/80" : "text-ink-3"}>· locked</span>}
            </Link>
          );
        })}
        <Link href="/courses" className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-line-2 px-4 py-2 text-sm font-semibold text-brand hover:bg-brand-soft">
          <Plus className="size-4" /> Add a class
        </Link>
      </nav>

      {/* hero */}
      <section className="relative mt-6 overflow-hidden rounded-[28px] p-8 text-white sm:p-10" style={{ background: `linear-gradient(120deg, ${m.color}, #1740e0)` }}>
        <div className="dotgrid absolute inset-0 opacity-20" aria-hidden />
        <div className="relative flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-white/80">{greet},</p>
            <h1 className="text-4xl font-extrabold">{s.first_name} {m.emoji}</h1>
            <p className="mt-2 text-white/85">Class {grade} · {course?.lab_name} · {s.school_name}</p>
          </div>
          {enrolment ? (
            <div className="flex items-center gap-5 rounded-3xl bg-white/15 p-5 backdrop-blur">
              <ProgressRing value={done / total} size={84} stroke={8} color="#fff" label={<span className="text-white">{Math.round((done / total) * 100)}%</span>} />
              <div>
                <p className="text-sm text-white/80">Experiments explored</p>
                <p className="text-2xl font-bold">{done} <span className="text-base font-medium text-white/70">/ {total}</span></p>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {enrolledCourses.length > 0 && (
            <Card className="p-6">
              <h2 className="text-xl font-bold">My courses</h2>
              <ul className="mt-2 divide-y divide-line">
                {enrolledCourses.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div><p className="text-lg font-semibold"><span aria-hidden>{c.emoji}</span> {c.title}</p>{(courseDates(c) || c.duration) && <p className="text-sm text-ink-2">{[courseDates(c), c.duration].filter(Boolean).join(" · ")}</p>}</div>
                    <LinkButton href={`/learn/course/${c.slug}`}>Open the course <ArrowRight className="size-4" /></LinkButton>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {enrolment ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <a href={labHref(grade)} className="group card relative overflow-hidden p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
                <div className="absolute -right-8 -top-8 size-32 rounded-full opacity-20 blur-2xl" style={{ background: m.color }} aria-hidden />
                <FlaskConical className="size-7" style={{ color: m.color }} />
                <h2 className="mt-4 text-xl font-bold">{LABS[grade].delivery === "download" ? "Download the lab" : "Open the lab"}</h2>
                <p className="mt-1 text-sm text-ink-2">{LABS[grade].delivery === "download" ? `${course?.lab_name} runs on your computer. Setup steps are on the class page.` : `${course?.lab_name}: your work saves automatically.`}</p>
                <span className="mt-4 inline-flex items-center gap-1 font-semibold text-brand">Launch <ArrowRight className="size-4 transition group-hover:translate-x-1" /></span>
              </a>
              <Link href={`/learn/${grade}`} className="group card p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
                <BookOpen className="size-7 text-brand" />
                <h2 className="mt-4 text-xl font-bold">Lesson plan</h2>
                <p className="mt-1 text-sm text-ink-2">Follow the lessons in order and track what you&apos;ve done.</p>
                <span className="mt-4 inline-flex items-center gap-1 font-semibold text-brand">Continue <ArrowRight className="size-4 transition group-hover:translate-x-1" /></span>
              </Link>
            </div>
          ) : (
            <Card className="relative overflow-hidden p-8">
              <div className="absolute -right-16 -top-16 size-56 rounded-full opacity-20 blur-3xl" style={{ background: m.color }} aria-hidden />
              <Rocket className="size-8" style={{ color: m.color }} />
              <h2 className="mt-4 text-2xl font-bold">Class {grade} opens after payment</h2>
              {!canPay && <p className="mt-2 max-w-lg font-medium">{PAY_LATER}</p>}
              <p className="mt-2 max-w-lg text-ink-2">You get the full {course?.lab_name}, the lesson plan and progress tracking until {formatDate(purchaseYear().validUntil)}.</p>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                {canPay ? <LinkButton href={`/checkout/${grade}`} size="lg">Pay {course ? formatINR(course.price_paise) : ""} <ArrowRight className="size-4" /></LinkButton> : <LinkButton href="/contact" size="lg">Contact us</LinkButton>}
                <Link href={`/learn/${grade}`} className="font-semibold text-brand hover:underline">Preview the lessons</Link>
              </div>
            </Card>
          )}

          <Card className="p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold"><Megaphone className="size-5 text-accent" /> Announcements</h2>
            {ann?.length ? (
              <ul className="mt-4 space-y-4">
                {ann.map((a) => (
                  <li key={a.id} className="rounded-2xl bg-sunk p-4">
                    <p className="font-semibold">{a.pinned && "📌 "}{a.title}</p>
                    <p className="mt-1 whitespace-pre-line text-sm text-ink-2">{a.body}</p>
                    <p className="mt-2 text-xs text-ink-3">{formatDate(a.created_at.slice(0, 10))} · {a.grade ? `Class ${a.grade}` : "Everyone"}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-ink-3">No announcements yet.</p>}
          </Card>
        </div>

        <aside className="space-y-6">
          {v.activeGrades.length > 0 && (
            <Card className="p-6">
              <h2 className="flex items-center gap-2 font-bold"><CalendarClock className="size-5 text-brand" /> Access</h2>
              <ul className="mt-2 space-y-1.5 text-sm text-ink-2">
                {v.activeGrades.map((g) => {
                  const e = activeEnrolment(v, g);
                  return <li key={g}><strong className="text-ink">Class {g}</strong>{e && <> · {e.academic_year} · until {formatDate(e.valid_until)}</>}</li>;
                })}
              </ul>
            </Card>
          )}
          <Card className="p-6">
            <h2 className="flex items-center gap-2 font-bold"><Receipt className="size-5 text-brand" /> Payments</h2>
            {payments.length ? (
              <ul className="mt-3 space-y-2 text-sm">
                {payments.map((o) => (
                  <li key={o.id} className="flex items-start justify-between gap-3">
                    <span><strong>{o.name}</strong><br />{formatINR(o.amount)}{o.on && ` · ${formatDate(o.on.slice(0, 10))}`}</span>
                    {o.receipt && <Link href={o.receipt} className="font-semibold text-brand hover:underline">Receipt</Link>}
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm text-ink-3">No payments yet.</p>}
          </Card>
          <Card className="p-6">
            <h2 className="flex items-center gap-2 font-bold"><Sparkles className="size-5 text-amber-500" /> Lab tips</h2>
            <ul className="mt-3 space-y-2 text-sm text-ink-2">
              <li>Use <strong>Chrome or Edge</strong> on a laptop with a webcam.</li>
              <li>Good, even light makes the AI much more accurate.</li>
              <li>The green dot on the lab&apos;s <em>My class</em> button means your work is saved.</li>
            </ul>
            <Link href="/account" className={buttonClass("ghost", "sm", "mt-3 -ml-3")}>Account & privacy →</Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}
