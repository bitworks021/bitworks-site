import type { Metadata } from "next";
import Link from "next/link";
import { adminDb } from "@/lib/admin-db";
import { GRADES } from "@/lib/config";
import { getSchools } from "@/lib/schools";
import { Alert, Badge, Button, Card } from "@/components/ui";
import { renameSchool } from "../actions";

export const metadata: Metadata = { title: "Schools" };

export default async function SchoolsPage() {
  const db = await adminDb();
  const [schools, { data: tg, error }] = await Promise.all([
    getSchools(),
    db.from("teacher_grades").select("teacher_id, school_key, grade"),
  ]);
  const teachersAt = (key: string) => new Set((tg ?? []).filter((t) => t.school_key === key).map((t) => t.teacher_id)).size;

  return (
    <div>
      <h1 className="text-3xl font-bold">Schools</h1>
      <p className="mt-1 text-ink-2">
        Every school that registered students gave (the school name is required when registering). Names are matched ignoring
        capitals and extra spaces. Give teachers a school and classes in{" "}
        <Link href="/admin/staff" className="font-semibold text-brand hover:underline">Teachers &amp; admins</Link>; they see only those students.
      </p>
      {error && (
        <div className="mt-6"><Alert tone="warn" title="One-time setup needed for teachers">
          Run <code>supabase/migrations/20261202090000_schools.sql</code> in the Supabase SQL editor so teachers can be linked to a school. The list below already works.
        </Alert></div>
      )}

      <div className="mt-6 space-y-4">
        {schools.map((sc) => (
          <Card key={sc.key} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{sc.name}</h2>
                <p className="text-sm text-ink-2">{sc.cities.join(", ") || "City not given"}</p>
              </div>
              <p className="text-sm text-ink-2">
                <Link href={`/admin/students?school=${encodeURIComponent(sc.key)}`} className="font-semibold text-brand hover:underline">{sc.students} student(s)</Link>
                {!error && <> · {teachersAt(sc.key)} teacher(s)</>}
              </p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {GRADES.filter((g) => sc.byGrade[g]).map((g) => <Badge key={g}>Class {g}: {sc.byGrade[g]}</Badge>)}
            </div>
            {sc.spellings.length > 1 && (
              <p className="mt-3 text-sm text-ink-3">Also written as: {sc.spellings.slice(1).map((n) => `“${n}”`).join(", ")}</p>
            )}
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold text-ink-2 hover:text-brand">Rename or merge</summary>
              <form action={renameSchool} className="mt-3 flex flex-wrap gap-2">
                <input type="hidden" name="key" value={sc.key} />
                <label className="sr-only" htmlFor={`r-${sc.key}`}>New name</label>
                <input id={`r-${sc.key}`} name="name" defaultValue={sc.name} required minLength={2} maxLength={160} list="school-names" className="input max-w-md" />
                <Button size="sm" variant="secondary">Save for all {sc.students} student(s)</Button>
              </form>
              <p className="mt-2 text-xs text-ink-3">Typing the name of another school in this list merges the two (for different spellings of the same school). Its teachers move with it.</p>
            </details>
          </Card>
        ))}
        {!schools.length && <Card className="p-8 text-center text-ink-3">No students have registered yet. Schools appear here as students register.</Card>}
      </div>
      <datalist id="school-names">{schools.map((s) => <option key={s.key} value={s.name} />)}</datalist>
    </div>
  );
}
