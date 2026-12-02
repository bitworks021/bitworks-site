import type { Metadata } from "next";
import Link from "next/link";
import { X } from "lucide-react";
import { adminDb } from "@/lib/admin-db";
import { GRADES } from "@/lib/config";
import { getSchools } from "@/lib/schools";
import { Alert, Badge, Button, Card } from "@/components/ui";
import { removeAssignment, setRole } from "../actions";

export const metadata: Metadata = { title: "Teachers & admins" };

export default async function StaffPage() {
  const db = await adminDb();
  const [{ data: staff }, { data: tg, error }, schools] = await Promise.all([
    db.from("profiles").select("id, email, full_name, role").in("role", ["teacher", "admin"]).order("role"),
    db.from("teacher_grades").select("teacher_id, school_name, school_key, grade").order("grade"),
    getSchools(),
  ]);
  return (
    <div>
      <h1 className="text-3xl font-bold">Teachers & admins</h1>
      <p className="mt-1 text-ink-2">
        The person must first create an account (Sign up). Then set their role here. A teacher sees only the students of the
        school and classes you give them (names and progress, no contact details). To give a teacher classes at another school, save again with that school.
      </p>
      {error && <div className="mt-6"><Alert tone="warn" title="One-time setup needed">Run <code>supabase/migrations/20261202090000_schools.sql</code> in the Supabase SQL editor before assigning teachers.</Alert></div>}
      <Card className="mt-6 p-6">
        <form action={setRole} className="grid gap-4 sm:grid-cols-[1fr_160px]">
          <label className="flex flex-col gap-1 text-sm font-semibold">Account email<input name="email" type="email" required className="input" /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">Role<select name="role" className="input"><option value="teacher">Teacher</option><option value="admin">Admin</option><option value="student">Remove staff role</option></select></label>
          <label className="flex flex-col gap-1 text-sm font-semibold sm:col-span-2">School <span className="font-normal text-ink-3">(required for teachers)</span>
            <select name="school" className="input" defaultValue="">
              <option value="">Select the school…</option>
              {schools.map((s) => <option key={s.key} value={s.name}>{s.name}{s.cities.length ? `, ${s.cities[0]}` : ""} ({s.students} students)</option>)}
            </select>
            {!schools.length && <span className="text-xs font-normal text-ink-3">Schools appear here once students from them have registered. See <Link href="/admin/schools" className="font-semibold text-brand">Schools</Link>.</span>}
          </label>
          <fieldset className="sm:col-span-2"><legend className="mb-2 text-sm font-semibold">Classes they teach at that school</legend>
            <div className="flex flex-wrap gap-3">{GRADES.map((g) => <label key={g} className="flex items-center gap-2 text-sm"><input type="checkbox" name="grades" value={g} className="size-[18px] accent-[var(--brand)]" /> Class {g}</label>)}</div>
          </fieldset>
          <div><Button>Save</Button></div>
        </form>
      </Card>
      <Card className="mt-6 divide-y divide-line">
        {(staff ?? []).map((p) => {
          const mine = (tg ?? []).filter((t) => t.teacher_id === p.id);
          return (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
              <span><strong>{p.full_name || p.email}</strong> <span className="text-ink-3">{p.email}</span></span>
              <span className="flex flex-wrap items-center gap-2">
                <Badge color={p.role === "admin" ? "#8b5cf6" : "#06b6d4"}>{p.role}</Badge>
                {mine.map((t) => (
                  <form key={`${t.school_key}-${t.grade}`} action={removeAssignment} className="inline-flex items-center gap-1 rounded-full bg-sunk py-0.5 pl-2.5 pr-1 text-xs font-semibold">
                    {t.school_name} · Class {t.grade}
                    <input type="hidden" name="teacher_id" value={p.id} />
                    <input type="hidden" name="school_key" value={t.school_key} />
                    <input type="hidden" name="grade" value={t.grade} />
                    <button aria-label={`Remove Class ${t.grade} at ${t.school_name}`} className="grid size-5 place-items-center rounded-full hover:bg-bad/15 hover:text-bad"><X className="size-3" /></button>
                  </form>
                ))}
                {p.role === "teacher" && !mine.length && <span className="text-xs text-bad">no school or classes yet</span>}
              </span>
            </div>
          );
        })}
      </Card>
    </div>
  );
}
