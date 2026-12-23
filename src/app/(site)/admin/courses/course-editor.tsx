"use client";
import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { ExternalLink, Loader2, Save, Trash2 } from "lucide-react";
import { DELIVERY } from "@/lib/config";
import type { FormState } from "@/app/(auth)/actions";
import { Alert, Button, Card, Field } from "@/components/ui";
import { deleteCatalogCourse, saveCatalogCourse } from "./actions";

export type EditorCourse = {
  id?: string; slug: string; title: string; subtitle: string; summary: string; emoji: string; color: string;
  audience: string; duration: string; format: string; price: number; price_note: string; grade: string;
  highlights: string; outcomes: string; requirements: string; modules: string; faqs: string;
  cta_label: string; sort_order: number; is_published: boolean;
  start_date: string; end_date: string; delivery_modes: string[];
};

const COLORS = ["#1740e0", "#f59e0b", "#ef476f", "#06b6d4", "#8b5cf6", "#16a34a", "#ff6b4a", "#0ea5e9"];

export function CourseEditor({ course, takenGrades, enrolments }: { course: EditorCourse; takenGrades: number[]; enrolments: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCatalogCourse, null);
  const [delState, delAction, deleting] = useActionState<FormState, FormData>(deleteCatalogCourse, null);
  const [color, setColor] = useState(course.color);
  const [grade, setGrade] = useState(course.grade);
  const e = (n: string) => state?.errors?.[n];
  const text = (name: keyof EditorCourse, label: string, opts: { hint?: string; required?: boolean; placeholder?: string; max?: number } = {}) => (
    <Field label={label} name={name} required={opts.required} error={e(name)} hint={opts.hint}>
      <input id={name} name={name} defaultValue={String(course[name] ?? "")} placeholder={opts.placeholder} maxLength={opts.max}
        className="input" aria-invalid={Boolean(e(name))} />
    </Field>
  );
  const area = (name: keyof EditorCourse, label: string, hint: string, rows = 5, placeholder = "") => (
    <Field label={label} name={name} error={e(name)} hint={hint} className="sm:col-span-2">
      <textarea id={name} name={name} defaultValue={String(course[name] ?? "")} rows={rows} placeholder={placeholder}
        className="input min-h-0 py-3 font-[inherit] leading-relaxed" aria-invalid={Boolean(e(name))} />
    </Field>
  );

  return (
    <div className="space-y-6">
      {/* onSubmit, not action: React empties an `action` form when it is done, which would lose the text after an error. */}
      <form onSubmit={(ev) => { ev.preventDefault(); const data = new FormData(ev.currentTarget); startTransition(() => action(data)); }} className="space-y-6" noValidate>
        {course.id && <input type="hidden" name="id" value={course.id} />}
        {state?.message && <Alert tone={state.ok ? "ok" : "bad"}>{state.message}</Alert>}

        <Card className="p-6">
          <h2 className="font-bold">Basics</h2>
          <p className="mt-1 text-sm text-ink-2">What appears on the course card and at the top of the course page.</p>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {text("title", "Course title", { required: true, placeholder: "Summer AI Camp", max: 120 })}
            {text("slug", "Page address", { hint: "Leave empty to make it from the title. Letters, numbers and dashes.", placeholder: "summer-ai-camp", max: 60 })}
            {text("subtitle", "Tagline", { placeholder: "Build three AI apps in two weeks", max: 200 })}
            {text("audience", "Who it is for", { placeholder: "Ages 9–12 · Classes 4–7", max: 80 })}
            {area("summary", "Description", "A few sentences about the course. Shown under the title.", 4)}
            <Field label="First day" name="start_date" error={e("start_date")} hint="Leave empty if students can start any time.">
              <input id="start_date" name="start_date" type="date" defaultValue={course.start_date} className="input" />
            </Field>
            <Field label="Last day" name="end_date" error={e("end_date")}>
              <input id="end_date" name="end_date" type="date" defaultValue={course.end_date} className="input" aria-invalid={Boolean(e("end_date"))} />
            </Field>
            <fieldset className="sm:col-span-2">
              <legend className="mb-1.5 text-sm font-semibold">How it is taught <span className="font-normal text-ink-3">(optional)</span></legend>
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                {Object.entries(DELIVERY).map(([value, label]) => (
                  <label key={value} className="flex items-center gap-2"><input type="checkbox" name="delivery_modes" value={value} defaultChecked={course.delivery_modes.includes(value)} className="size-5 accent-[var(--brand)]" /> {label}</label>
                ))}
              </div>
            </fieldset>
            {text("duration", "Duration", { placeholder: "2 weeks · 10 sessions", max: 80 })}
            {text("format", "Format", { placeholder: "Live online classes + browser lab", max: 120 })}
            <Field label="Icon (an emoji)" name="emoji" error={e("emoji")}>
              <input id="emoji" name="emoji" defaultValue={course.emoji} maxLength={16} className="input text-2xl" />
            </Field>
            <Field label="Colour" name="color" error={e("color")}>
              <div className="flex items-center gap-2">
                <input id="color" name="color" type="color" value={color} onChange={(ev) => setColor(ev.target.value)} className="h-11 w-14 cursor-pointer rounded-xl border border-line-2 bg-elev p-1" />
                {COLORS.map((c) => (
                  <button key={c} type="button" onClick={() => setColor(c)} aria-label={`Use colour ${c}`}
                    className="size-7 rounded-full border-2 transition hover:scale-110" style={{ background: c, borderColor: c === color ? "var(--ink)" : "transparent" }} />
                ))}
              </div>
            </Field>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-bold">Price & enrolment</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field label="Price (₹, including tax)" name="price" required error={e("price")} hint="0 makes the course free.">
              <input id="price" name="price" type="number" min={0} step="1" defaultValue={course.price} className="input" aria-invalid={Boolean(e("price"))} />
            </Field>
            {text("price_note", "Price note", { placeholder: "per student · one-time", max: 120 })}
            <Field label="Linked class lab" name="grade" error={e("grade")}
              hint={grade ? `Students buy it through the Class ${grade} checkout and get the Class ${grade} lab. Any registered student can add it.` : "None: the lessons you add on this course open for a student after payment."}>
              <select id="grade" name="grade" value={grade} onChange={(ev) => setGrade(ev.target.value)} className="input">
                <option value="">None (a separate course)</option>
                {[3, 4, 5, 6, 7, 8].map((g) => (
                  <option key={g} value={g} disabled={takenGrades.includes(g)}>Class {g} lab{takenGrades.includes(g) ? " (has a page)" : ""}</option>
                ))}
              </select>
            </Field>
            {text("cta_label", "Button text", { hint: "Optional. The default is “Enrol & pay”.", placeholder: "Join the camp", max: 60 })}
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-bold">Course content</h2>
          <p className="mt-1 text-sm text-ink-2">Used by the standard page and by the page builder&apos;s “Course details” blocks. Empty sections are hidden.</p>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {area("highlights", "What's included", "One per line. Shown with ticks next to the price.", 4, "10 live sessions\nCertificate of completion")}
            {area("requirements", "What students need", "One per line.", 4, "Laptop with a webcam\nChrome or Edge")}
            {area("outcomes", "What students will be able to do", "One per line.", 5, "Train an image classifier with their own photos")}
            {area("modules", "Course plan", "One step per line: Title | short description", 6, "Week 1: How computers see | Pixels, colours and cameras\nWeek 2: Teach the AI | Collect data and train a model")}
            {area("faqs", "Questions & answers", "One per line: Question | Answer", 5, "Is there homework? | Short practice tasks after each session.")}
          </div>
        </Card>

        <Card className="flex flex-wrap items-center gap-5 p-6">
          <label className="flex items-center gap-2.5 font-semibold">
            <input type="checkbox" name="is_published" defaultChecked={course.is_published} className="size-5 accent-[var(--brand)]" />
            Published (visible on the Courses page)
          </label>
          <label className="flex items-center gap-2 text-sm">Order on the page
            <input name="sort_order" type="number" min={0} max={10000} defaultValue={course.sort_order} className="input w-24" />
          </label>
          <div className="ml-auto flex flex-wrap gap-2">
            {course.id && <Link href={`/courses/${course.slug}`} target="_blank" className="inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-sm font-semibold text-ink-2 hover:bg-sunk">View page <ExternalLink className="size-4" /></Link>}
            <Button disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} {course.id ? "Save changes" : "Create course"}</Button>
          </div>
        </Card>
      </form>

      {course.id && !course.grade && (
        <Card className="border-bad/30 p-6">
          <h2 className="font-bold text-bad">Delete course</h2>
          <p className="mt-1 text-sm text-ink-2">
            {enrolments ? `${enrolments} student(s) are enrolled, so this course cannot be deleted. Unpublish it instead.` : "Removes the course page. This cannot be undone."}
          </p>
          {delState?.message && <div className="mt-3"><Alert tone="bad">{delState.message}</Alert></div>}
          {!enrolments && (
            <form action={delAction} onSubmit={(ev) => { if (!confirm(`Delete “${course.title}”?`)) ev.preventDefault(); }} className="mt-4">
              <input type="hidden" name="id" value={course.id} />
              <Button variant="danger" disabled={deleting}><Trash2 className="size-4" /> Delete course</Button>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}
