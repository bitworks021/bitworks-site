"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import type { FormState } from "@/app/(auth)/actions";
import type { Material } from "@/lib/materials";
import { Alert, Button, Field } from "@/components/ui";
import { deleteMaterial, saveMaterial } from "./actions";

/** Lessons and links that students see after payment. */
export function MaterialsEditor({ courseId, items }: { courseId: string; items: Material[] }) {
  const next = Math.max(0, ...items.map((m) => m.position)) + 10;
  return (
    <div className="space-y-4">
      {items.map((m) => (
        <details key={m.id} className="rounded-2xl border border-line p-4">
          <summary className="cursor-pointer font-semibold">{m.title}</summary>
          <MaterialForm courseId={courseId} item={m} position={m.position} />
        </details>
      ))}
      <div className="rounded-2xl bg-sunk p-4">
        <h3 className="font-semibold">Add a lesson</h3>
        <MaterialForm key={items.length} courseId={courseId} position={Math.min(next, 10000)} />
      </div>
    </div>
  );
}

function MaterialForm({ courseId, item, position }: { courseId: string; item?: Material; position: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveMaterial, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && !item) form.current?.reset(); }, [state, item]);
  const id = (n: string) => `${n}-${item?.id ?? "new"}`;
  const bad = (n: string) => state?.errors?.[n];
  return (
    <form ref={form} noValidate className="mt-4 grid gap-4 sm:grid-cols-[1fr_110px]"
      onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }}>
      <input type="hidden" name="course_id" value={courseId} />
      {item && <input type="hidden" name="id" value={item.id} />}
      <Field label="Title" name={id("title")} required error={bad("title")}><input id={id("title")} name="title" defaultValue={item?.title} maxLength={160} className="input" /></Field>
      <Field label="Order" name={id("position")} hideOptional error={bad("position")}><input id={id("position")} name="position" type="number" min={0} max={10000} defaultValue={position} className="input" /></Field>
      <Field label="Link" name={id("url")} error={bad("url")} hint="A YouTube video plays on the page. Other links (live class, document) open in a new tab." className="sm:col-span-2">
        <input id={id("url")} name="url" type="url" defaultValue={item?.url} maxLength={1000} placeholder="https://" className="input" />
      </Field>
      <Field label="Note to students" name={id("note")} error={bad("note")} className="sm:col-span-2"><textarea id={id("note")} name="note" defaultValue={item?.note} maxLength={4000} rows={3} className="input" /></Field>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button size="sm" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} {item ? "Save lesson" : "Add lesson"}</Button>
        {item && <Button type="button" size="sm" variant="ghost" className="text-bad" disabled={pending}
          onClick={() => { if (confirm(`Delete “${item.title}”? Students will no longer see it.`)) { const d = new FormData(); d.set("id", item.id); startTransition(() => deleteMaterial(d)); } }}>Delete</Button>}
      </div>
      {state?.message && <div className="sm:col-span-2"><Alert tone={state.ok ? "ok" : "bad"}>{state.message}</Alert></div>}
    </form>
  );
}
