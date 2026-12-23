/**
 * The blocks admins build pages from. Used twice with the same markup: on the live page
 * (server) and inside the editor (browser), so nothing here may need the server or a hook.
 * A block with nothing filled in shows a hint in the editor and nothing on the live page.
 */
import Link from "next/link";
import clsx from "clsx";
import type { ComponentType, ReactNode } from "react";
import { ArrowRight, CalendarDays, Check, CheckCircle2, Clock, MapPin, Monitor, Users } from "lucide-react";
import type { CatalogCourse } from "@/lib/catalog";
import type { ButtonProps, CourseStep, PageMeta, Picture, Source, Tone } from "@/lib/page-builder/types";
import { safeHref, safeImage, youtubeId } from "@/lib/page-builder/safe";
import { courseDates, deliveryText, formatINR, preview } from "@/lib/config";
import { CourseCard } from "@/components/course-card";
import { Robot3D } from "@/components/robot-3d";
import { SyllabusUnits } from "@/components/syllabus";

export type Ctx = { puck: { metadata: Record<string, unknown>; isEditing: boolean } };
const meta = (c: Ctx) => c.puck.metadata as unknown as PageMeta;

const TONES: Record<Tone, string> = {
  paper: "bg-bg text-ink", white: "bg-elev text-ink", sun: "bg-sun text-ink", ink: "bg-ink text-white", blue: "bg-brand text-white",
};
const onDark = (t: Tone) => t === "ink" || t === "blue";

/** A full-width band. Inside a Columns block `.bw-wrap` loses its own margins (globals.css). */
function Band({ tone = "paper", children, narrow, className }: { tone?: Tone; children: ReactNode; narrow?: boolean; className?: string }) {
  return (
    <section className={clsx("bw-band", TONES[tone] ?? TONES.paper)}>
      <div className={clsx("bw-wrap mx-auto px-4 py-10 sm:px-6 sm:py-14", narrow ? "max-w-3xl" : "max-w-7xl", className)}>{children}</div>
    </section>
  );
}

function Title({ children }: { children?: ReactNode }) {
  return children ? <h2 className="mb-6 text-3xl font-extrabold leading-tight sm:text-4xl">{children}</h2> : null;
}

function Hint({ ctx, children }: { ctx: Ctx; children: ReactNode }) {
  if (!ctx.puck.isEditing) return null;
  return (
    <div className="bw-wrap mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <p className="rounded-2xl border-2 border-dashed border-line-2 bg-sunk px-5 py-6 text-center text-ink-2">{children}</p>
    </div>
  );
}

function Img({ picture, className }: { picture?: Picture; className?: string }) {
  const src = safeImage(picture?.src);
  // eslint-disable-next-line @next/next/no-img-element -- pictures come from any address the admin chose
  return src ? <img src={src} alt={picture?.alt ?? ""} loading="lazy" className={className} /> : null;
}

/** The button of a block: the live enrol button, or a link the admin typed. */
function Action({ kind, label, href, step, dark }: { kind: ButtonProps["buttonKind"]; label: string; href: string; step: CourseStep; dark?: boolean }) {
  const link = kind === "enrol"
    ? step.enrolled ? step.primary ?? { href: "/dashboard", label: "You are enrolled. Go to your dashboard" }
      : step.primary && { href: step.primary.href, label: label || step.primary.label }
    : kind === "link" && safeHref(href) ? { href: safeHref(href)!, label: label || "Read more" } : null;
  if (!link) return null;
  const cls = actionClass(dark);
  const body = <>{link.label} <ArrowRight className="size-5 shrink-0" aria-hidden /></>;
  return link.href.startsWith("/") ? <Link href={link.href} className={cls}>{body}</Link> : <a href={link.href} className={cls}>{body}</a>;
}
const actionClass = (dark?: boolean) => clsx("inline-flex min-h-13 items-center gap-2 rounded-full px-7 py-3 text-lg font-bold transition",
  dark ? "bg-sun text-ink hover:bg-white" : "bg-ink text-white hover:bg-brand");

const courseFacts = (c: CatalogCourse) => ([
  c.audience && { icon: Users, text: c.audience },
  courseDates(c) && { icon: CalendarDays, text: courseDates(c) },
  c.duration && { icon: Clock, text: c.duration },
  deliveryText(c) && { icon: MapPin, text: deliveryText(c) },
  c.format && { icon: Monitor, text: c.format },
].filter(Boolean)) as { icon: ComponentType<{ className?: string }>; text: string }[];

// ------------------------------------------------------------------ banner
export type BannerProps = ButtonProps & { eyebrow: string; title: string; text: string; visual: "robot" | "image" | "none"; image: Picture; tone: Tone; showFacts: "yes" | "no" };
export function Banner(p: BannerProps & Ctx) {
  const { course, step } = meta(p);
  const facts = p.showFacts === "yes" && course ? courseFacts(course) : [];
  const dark = onDark(p.tone);
  const visual = p.visual === "robot" ? <Robot3D /> : p.visual === "image" ? (safeImage(p.image?.src)
    ? <Img picture={p.image} className="max-h-[520px] w-full rounded-[28px] object-cover" />
    : p.puck.isEditing ? <p className="rounded-[28px] border-2 border-dashed border-current px-6 py-24 text-center">Choose a picture on the right</p> : null) : null;
  return (
    <Band tone={p.tone} className={clsx("grid items-center gap-10", visual && "lg:grid-cols-2")}>
      <div className="min-w-0">
        {p.eyebrow && <p className="mb-3 text-lg font-bold">{p.eyebrow}</p>}
        <h1 className="text-5xl font-extrabold leading-[1.02] text-balance sm:text-6xl">{p.title || course?.title}</h1>
        {p.text && <p className="mt-5 max-w-xl whitespace-pre-line text-xl">{p.text}</p>}
        {facts.length > 0 && (
          <ul className="mt-6 flex flex-wrap gap-2">
            {facts.map((f) => <li key={f.text} className="inline-flex items-center gap-1.5 rounded-full border-2 border-current px-3.5 py-1 font-semibold"><f.icon className="size-4 shrink-0" /> {f.text}</li>)}
          </ul>
        )}
        <div className="mt-8"><Action kind={p.buttonKind} label={p.buttonLabel} href={p.buttonHref} step={step} dark={dark} /></div>
      </div>
      {visual && <div className="min-w-0">{visual}</div>}
    </Band>
  );
}

// ------------------------------------------------------------------ text and pictures
export type TextProps = { title: string; body: ReactNode; tone: Tone };
export function TextBlock(p: TextProps & Ctx) {
  return <Band tone={p.tone} narrow><Title>{p.title}</Title><div className="bw-prose">{p.body}</div></Band>;
}

export type PhotoTextProps = ButtonProps & { title: string; body: ReactNode; image: Picture; side: "left" | "right"; tone: Tone };
export function PhotoText(p: PhotoTextProps & Ctx) {
  const has = safeImage(p.image?.src);
  return (
    <Band tone={p.tone} className="grid items-center gap-8 md:grid-cols-2 md:gap-12">
      <div className={clsx("min-w-0", p.side === "right" && "md:order-2")}>
        {has ? <Img picture={p.image} className="w-full rounded-[28px] object-cover" />
          : p.puck.isEditing && <p className="rounded-[28px] border-2 border-dashed border-current px-6 py-20 text-center">Choose a picture on the right</p>}
      </div>
      <div className="min-w-0">
        <Title>{p.title}</Title>
        <div className="bw-prose">{p.body}</div>
        <div className="mt-6"><Action kind={p.buttonKind} label={p.buttonLabel} href={p.buttonHref} step={meta(p).step} dark={onDark(p.tone)} /></div>
      </div>
    </Band>
  );
}

export type PictureProps = { image: Picture; caption: string; width: "text" | "wide" };
export function PictureBlock(p: PictureProps & Ctx) {
  if (!safeImage(p.image?.src)) return <Hint ctx={p}>Picture: choose one on the right.</Hint>;
  return (
    <Band narrow={p.width === "text"}>
      <figure>
        <Img picture={p.image} className="w-full rounded-[28px]" />
        {p.caption && <figcaption className="mt-3 text-ink-2">{p.caption}</figcaption>}
      </figure>
    </Band>
  );
}

export type GalleryProps = { title: string; items: { image: Picture; caption: string }[]; tone: Tone };
export function Gallery(p: GalleryProps & Ctx) {
  const items = (p.items ?? []).filter((i) => safeImage(i.image?.src));
  if (!items.length) return <Hint ctx={p}>Photo gallery: add pictures on the right.</Hint>;
  return (
    <Band tone={p.tone}>
      <Title>{p.title}</Title>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4">
        {items.map((i, n) => (
          <li key={n}><Img picture={i.image} className="aspect-[4/3] w-full rounded-[20px] object-cover" />{i.caption && <p className="mt-2">{i.caption}</p>}</li>
        ))}
      </ul>
    </Band>
  );
}

export type VideoProps = { title: string; url: string };
export function Video(p: VideoProps & Ctx) {
  const id = youtubeId(p.url);
  if (!id) return <Hint ctx={p}>{p.url ? "This is not a YouTube video link. Copy the link from YouTube’s Share button." : "Video: paste a YouTube link on the right."}</Hint>;
  return (
    <Band narrow>
      <Title>{p.title}</Title>
      <iframe src={`https://www.youtube-nocookie.com/embed/${id}`} title={p.title || "Video"} loading="lazy" allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen" className="aspect-video w-full rounded-[20px] bg-ink" />
    </Band>
  );
}

// ------------------------------------------------------------------ lists
export type CardsProps = { title: string; items: { icon: string; title: string; text: string; href: string }[]; tone: Tone };
export function Cards(p: CardsProps & Ctx) {
  const items = (p.items ?? []).filter((i) => i.title || i.text);
  if (!items.length) return <Hint ctx={p}>Cards: add some on the right.</Hint>;
  return (
    <Band tone={p.tone}>
      <Title>{p.title}</Title>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,250px),1fr))] gap-4">
        {items.map((i, n) => {
          const href = safeHref(i.href);
          const body = <>{i.icon && <span className="mb-3 block text-4xl" aria-hidden>{i.icon}</span>}<h3 className="text-2xl font-bold">{i.title}</h3>{i.text && <p className="mt-2 whitespace-pre-line text-ink-2">{i.text}</p>}</>;
          const cls = "block h-full rounded-[24px] border border-line bg-elev p-6 text-ink";
          return <li key={n}>{href ? <a href={href} className={clsx(cls, "transition hover:border-brand")}>{body}</a> : <div className={cls}>{body}</div>}</li>;
        })}
      </ul>
    </Band>
  );
}

export type LessonPlanProps = { title: string; source: Source; items: { title: string; text: string }[]; tone: Tone };
export function LessonPlan(p: LessonPlanProps & Ctx) {
  const { course, curriculum } = meta(p);
  const own = (p.items ?? []).filter((i) => i.title);
  const items = p.source === "course" ? (course?.modules ?? []).map((m) => ({ title: m.title, text: m.description })) : own;
  const units = p.source === "course" ? curriculum : null;
  if (!items.length && !units) return <Hint ctx={p}>{p.source === "course" ? "Lesson plan: this course has no course plan yet. Add it in the course details, or choose “Written here”." : "Lesson plan: add steps on the right."}</Hint>;
  return (
    <Band tone={p.tone}>
      <Title>{p.title}</Title>
      {items.length > 0 && (
        <ol className="space-y-3">
          {items.map((m, i) => (
            <li key={i} className="flex gap-5 rounded-[24px] border border-line bg-elev p-5 text-ink">
              <span className="grid size-12 shrink-0 place-items-center rounded-full border-4 border-ink bg-sun font-display text-xl font-extrabold leading-none">{i + 1}</span>
              <div className="min-w-0 self-center"><h3 className="text-xl font-bold">{m.title}</h3>{m.text && <p className="mt-1 whitespace-pre-line text-ink-2">{m.text}</p>}</div>
            </li>
          ))}
        </ol>
      )}
      {units && <div className={clsx("text-ink", items.length > 0 && "mt-8")}><SyllabusUnits curriculum={units} color={course?.color ?? "var(--brand)"} /></div>}
    </Band>
  );
}

export type ChecklistProps = { title: string; source: "highlights" | "outcomes" | "requirements" | "own"; items: { text: string }[]; tone: Tone };
export function Checklist(p: ChecklistProps & Ctx) {
  const { course, curriculum } = meta(p);
  const items = p.source === "own" ? (p.items ?? []).map((i) => i.text).filter(Boolean)
    : p.source === "outcomes" && !course?.outcomes.length ? (curriculum?.outcomes ?? []).map((o) => o.text.replace(/`/g, ""))
      : course?.[p.source] ?? [];
  if (!items.length) return <Hint ctx={p}>{p.source === "own" ? "Checklist: add lines on the right." : "Checklist: the course details have nothing for this list yet."}</Hint>;
  return (
    <Band tone={p.tone}>
      <Title>{p.title}</Title>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-x-8 gap-y-3 text-lg">
        {items.map((t, n) => <li key={n} className="flex gap-3"><Check className="mt-1 size-5 shrink-0" strokeWidth={3} aria-hidden /> {t}</li>)}
      </ul>
    </Band>
  );
}

export type QuestionsProps = { title: string; source: Source; items: { q: string; a: string }[]; tone: Tone };
export function Questions(p: QuestionsProps & Ctx) {
  const items = (p.source === "course" ? meta(p).course?.faqs ?? [] : p.items ?? []).filter((i) => i.q);
  if (!items.length) return <Hint ctx={p}>{p.source === "course" ? "Questions: the course details have no questions yet." : "Questions: add some on the right."}</Hint>;
  return (
    <Band tone={p.tone} narrow>
      <Title>{p.title}</Title>
      <div className="space-y-3">
        {items.map((f, n) => (
          <details key={n} className="group rounded-[20px] border border-line bg-elev p-5 text-ink [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold">
              {f.q}<span className="grid size-8 shrink-0 place-items-center rounded-full bg-sun transition group-open:rotate-45" aria-hidden>+</span>
            </summary>
            <p className="mt-3 whitespace-pre-line text-ink-2">{f.a}</p>
          </details>
        ))}
      </div>
    </Band>
  );
}

// ------------------------------------------------------------------ selling
export type PriceProps = { title: string; course: string; showIncluded: "yes" | "no"; tone: Tone };
export function Price(p: PriceProps & Ctx) {
  const m = meta(p);
  const other = p.course && p.course !== m.course?.id ? m.courses.find((c) => c.id === p.course) : null;
  const c = p.course ? (p.course === m.course?.id ? m.course : other) : m.course;
  if (!c) return <Hint ctx={p}>{p.course ? "Price: that course is not published, so visitors will not see this block." : "Price: choose a course on the right."}</Hint>;
  const step: CourseStep = other ? { primary: { href: `/courses/${c.slug}`, label: "See the course" } } : m.step;
  const facts = courseFacts(c);
  return (
    <Band tone={p.tone} narrow>
      <div className="rounded-[28px] border-4 border-ink bg-elev p-6 text-ink sm:p-9">
        <h2 className="text-2xl font-bold">{p.title || c.title}</h2>
        <p className={clsx("mt-2 font-display font-extrabold leading-none", preview ? "text-3xl" : "text-6xl")}>{preview ? "Price announced soon" : c.price_paise ? formatINR(c.price_paise) : "Free"}</p>
        {!preview && c.price_note && c.price_paise > 0 && <p className="mt-1 text-ink-2">{c.price_note}</p>}
        {facts.length > 0 && <ul className="mt-5 space-y-2">{facts.map((f) => <li key={f.text} className="flex gap-2.5"><f.icon className="mt-1 size-4 shrink-0" /> {f.text}</li>)}</ul>}
        {p.showIncluded === "yes" && c.highlights.length > 0 && (
          <ul className="mt-5 grid gap-2 border-t border-line pt-5 sm:grid-cols-2">{c.highlights.map((h) => <li key={h} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0" strokeWidth={3} /> {h}</li>)}</ul>
        )}
        <div className="mt-7 space-y-4">
          {step.note && <p className="rounded-2xl bg-brand-soft px-4 py-3">{step.note}</p>}
          {step.enrolled && <p className="flex items-center gap-2 font-bold"><CheckCircle2 className="size-5" /> You are enrolled in this course</p>}
          {step.primary && <Link href={step.primary.href} className={actionClass()}>{step.primary.label} <ArrowRight className="size-5 shrink-0" aria-hidden /></Link>}
          {step.secondary && <p><Link href={step.secondary.href} className="font-semibold text-brand underline">{step.secondary.label}</Link></p>}
          {!preview && c.price_paise > 0 && !step.enrolled && <p className="text-sm text-ink-3">Secure payment by Razorpay: UPI, cards and net banking.</p>}
        </div>
      </div>
    </Band>
  );
}

export type CourseListProps = { title: string; tone: Tone };
export function CourseList(p: CourseListProps & Ctx) {
  const list = meta(p).courses;
  if (!list.length) return <Hint ctx={p}>Course list: no published courses yet.</Hint>;
  return (
    <Band tone={p.tone}>
      <Title>{p.title}</Title>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-5 text-ink">{list.map((c) => <li key={c.id}><CourseCard course={c} /></li>)}</ul>
    </Band>
  );
}

export type CallToActionProps = ButtonProps & { title: string; text: string; tone: Tone };
export function CallToAction(p: CallToActionProps & Ctx) {
  return (
    <Band tone={p.tone} className="flex flex-wrap items-center justify-between gap-6">
      <div className="min-w-0 flex-[1_1_320px]"><h2 className="text-4xl font-extrabold leading-tight">{p.title}</h2>{p.text && <p className="mt-2 whitespace-pre-line text-xl">{p.text}</p>}</div>
      <Action kind={p.buttonKind} label={p.buttonLabel} href={p.buttonHref} step={meta(p).step} dark={onDark(p.tone)} />
    </Band>
  );
}

export type ButtonBlockProps = ButtonProps;
export function ButtonBlock(p: ButtonBlockProps & Ctx) {
  const step = meta(p).step;
  const shows = p.buttonKind === "enrol" ? step.primary || step.enrolled : safeHref(p.buttonHref);
  if (!shows) return <Hint ctx={p}>Button: {p.buttonKind === "enrol" ? "the enrol button appears here on a course page." : "type where it goes on the right."}</Hint>;
  return <Band><Action kind={p.buttonKind} label={p.buttonLabel} href={p.buttonHref} step={step} /></Band>;
}

// ------------------------------------------------------------------ layout
type SlotRender = (props?: { className?: string; minEmptyHeight?: number }) => ReactNode;
export type ColumnsView = { layout: "1-1" | "1-2" | "2-1" | "1-1-1"; left: SlotRender; middle: SlotRender; right: SlotRender; tone: Tone };
const GRID = { "1-1": "md:grid-cols-2", "1-2": "md:grid-cols-[1fr_2fr]", "2-1": "md:grid-cols-[2fr_1fr]", "1-1-1": "md:grid-cols-3" };
export function Columns(p: ColumnsView & Ctx) {
  const Left = p.left, Middle = p.middle, Right = p.right;
  const cell = { className: "bw-col min-w-0", minEmptyHeight: 120 };
  return (
    <Band tone={p.tone} className={clsx("grid gap-8 md:gap-12", GRID[p.layout] ?? GRID["1-1"])}>
      {Left(cell)}{p.layout === "1-1-1" && Middle(cell)}{Right(cell)}
    </Band>
  );
}

