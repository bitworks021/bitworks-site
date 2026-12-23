import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { formatINR, preview } from "@/lib/config";
import type { CatalogCourse } from "@/lib/catalog";

/** A course in a grid. Clicking it opens the course page (/courses/<slug>). */
export function CourseCard({ course: c }: { course: CatalogCourse }) {
  return (
    <Link href={`/courses/${c.slug}`} className="group card relative flex h-full flex-col overflow-hidden p-6 transition hover:-translate-y-1 hover:shadow-lift">
      <div className="absolute -right-10 -top-10 size-36 rounded-full opacity-25 blur-2xl transition group-hover:opacity-40" style={{ background: c.color }} aria-hidden />
      <div className="flex items-center justify-between gap-3">
        <span className="grid size-12 place-items-center rounded-2xl text-2xl" style={{ background: `color-mix(in oklab, ${c.color} 16%, transparent)` }} aria-hidden>{c.emoji}</span>
        {c.audience && <span className="text-right text-xs font-semibold text-ink-3">{c.audience}</span>}
      </div>
      <h3 className="mt-5 text-xl font-bold">{c.title}</h3>
      {c.subtitle && <p className="mt-1 font-medium" style={{ color: c.color }}>{c.subtitle}</p>}
      {c.duration && <p className="mt-2 text-sm text-ink-2">{c.duration}{c.format ? ` · ${c.format}` : ""}</p>}
      {c.highlights.length > 0 && (
        <ul className="mt-4 space-y-1.5 text-sm">
          {c.highlights.slice(0, 3).map((s) => <li key={s} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0" style={{ color: c.color }} /> {s}</li>)}
        </ul>
      )}
      <div className="mt-auto flex items-end justify-between gap-3 pt-6">
        <div>
          <span className={preview ? "font-semibold" : "text-2xl font-bold"}>{preview ? "Price announced soon" : c.price_paise ? formatINR(c.price_paise) : "Free"}</span>
          {!preview && c.price_note && c.price_paise > 0 && <span className="block text-xs text-ink-3">{c.price_note}</span>}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand">Details <ArrowRight className="size-4 transition group-hover:translate-x-1" /></span>
      </div>
    </Link>
  );
}
