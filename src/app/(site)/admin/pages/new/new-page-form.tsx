"use client";
import { startTransition, useActionState } from "react";
import { Loader2 } from "lucide-react";
import type { FormState } from "@/app/(auth)/actions";
import type { PageTemplateInfo } from "@/lib/page-builder/types";
import { Alert, Button, Card, Field } from "@/components/ui";
import { createPage } from "../actions";

export function NewPageForm({ course, templates }: { course: { id: string } | null; templates: PageTemplateInfo[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createPage, null);
  const e = (n: string) => state?.errors?.[n];
  return (
    // onSubmit, not action: React empties an `action` form when it is done, which would lose the text after an error.
    <form onSubmit={(ev) => { ev.preventDefault(); const data = new FormData(ev.currentTarget); startTransition(() => action(data)); }} className="space-y-6">
      {state?.message && <Alert tone="bad">{state.message}</Alert>}
      {course ? <input type="hidden" name="course" value={course.id} /> : (
        <Card className="grid gap-5 p-6 sm:grid-cols-2">
          <Field label="Page name" name="title" required error={e("title")}>
            <input id="title" name="title" maxLength={120} required placeholder="About our school" className="input" aria-invalid={Boolean(e("title"))} />
          </Field>
          <Field label="Page address" name="slug" error={e("slug")} hint="Leave empty to make it from the name.">
            <input id="slug" name="slug" maxLength={60} placeholder="about" className="input" aria-invalid={Boolean(e("slug"))} />
          </Field>
        </Card>
      )}
      <fieldset>
        <legend className="mb-3 text-xl font-bold">Template</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {templates.map((t, i) => (
            <label key={t.id} className="card flex cursor-pointer gap-3 p-5 has-checked:border-brand has-checked:ring-2 has-checked:ring-brand">
              <input type="radio" name="template" value={t.id} defaultChecked={i === 0} className="mt-1 size-5 shrink-0 accent-[var(--brand)]" />
              <span><span className="block font-bold">{t.name}</span><span className="text-sm text-ink-2">{t.description}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <Button disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Create and open the editor</Button>
    </form>
  );
}
