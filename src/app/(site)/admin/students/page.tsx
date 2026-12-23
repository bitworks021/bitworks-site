import type { Metadata } from "next";
import Link from "next/link";
import { Download, Search } from "lucide-react";
import { adminDb } from "@/lib/admin-db";
import { academicYear } from "@/lib/academic-year";
import { Badge, buttonClass, Card } from "@/components/ui";
import { GRADES } from "@/lib/config";
import { getSchools, schoolKey } from "@/lib/schools";

export const metadata: Metadata = { title: "Students" };

export default async function StudentsPage({ searchParams }: PageProps<"/admin/students">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const g = typeof sp.grade === "string" && ["3", "4", "5", "6", "7", "8"].includes(sp.grade) ? Number(sp.grade) : null;
  const school = typeof sp.school === "string" ? schoolKey(sp.school.slice(0, 200)) : "";
  const db = await adminDb();
  let query = db.from("students").select("user_id, first_name, last_name, grade, school_name, city, parent_phone, parent_email, created_at").order("created_at", { ascending: false }).limit(200);
  if (g) query = query.eq("grade", g);
  if (school) query = query.eq("school_key", school);
  if (q) {
    const safe = q.replace(/[%,()]/g, " ");
    query = query.or(`first_name.ilike.%${safe}%,last_name.ilike.%${safe}%,school_name.ilike.%${safe}%,parent_email.ilike.%${safe}%,parent_phone.ilike.%${safe}%,city.ilike.%${safe}%`);
  }
  const [{ data: rows }, { data: enrol }, schools] = await Promise.all([
    query,
    db.from("enrolments").select("user_id").eq("academic_year", academicYear().label).eq("revoked", false),
    getSchools(),
  ]);
  const paid = new Set((enrol ?? []).map((e) => e.user_id));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-3xl font-bold">Students</h1><p className="mt-1 text-ink-2">{rows?.length ?? 0} shown</p></div>
        <a href={`/api/admin/export?${new URLSearchParams({ ...(g ? { grade: String(g) } : {}) })}`} className={buttonClass("secondary", "sm")}><Download className="size-4" /> Export CSV</a>
      </div>
      <form className="mt-6 flex flex-wrap gap-3" role="search">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <label htmlFor="q" className="sr-only">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Name, school, city, phone or email" className="input pl-10" />
        </div>
        <label htmlFor="grade" className="sr-only">Class</label>
        <select id="grade" name="grade" defaultValue={g ?? ""} className="input w-40">
          <option value="">All classes</option>{GRADES.map((x) => <option key={x} value={x}>Class {x}</option>)}
        </select>
        <label htmlFor="school" className="sr-only">School</label>
        <select id="school" name="school" defaultValue={school} className="input w-56">
          <option value="">All schools</option>
          {schools.map((x) => <option key={x.key} value={x.key}>{x.name} ({x.students})</option>)}
        </select>
        <button className={buttonClass("primary", "md")}>Filter</button>
      </form>
      <Card className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-sunk text-left text-ink-3"><tr>
            <th className="px-4 py-3 font-medium">Student</th><th className="px-4 py-3 font-medium">Class</th><th className="px-4 py-3 font-medium">School</th>
            <th className="px-4 py-3 font-medium">Parent contact</th><th className="px-4 py-3 font-medium">Status</th></tr></thead>
          <tbody className="divide-y divide-line">
            {(rows ?? []).map((s) => (
              <tr key={s.user_id} className="hover:bg-sunk/60">
                <td className="px-4 py-3"><Link href={`/admin/students/${s.user_id}`} className="font-semibold hover:text-brand">{s.first_name} {s.last_name}</Link></td>
                <td className="px-4 py-3">{s.grade}</td>
                <td className="px-4 py-3 text-ink-2">{s.school_name}, {s.city}</td>
                <td className="px-4 py-3 text-ink-2">+91 {s.parent_phone}<br /><span className="text-xs">{s.parent_email}</span></td>
                <td className="px-4 py-3">{paid.has(s.user_id) ? <Badge color="#10b981">Paid</Badge> : <Badge color="#f59e0b">Not paid</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows?.length && <p className="p-8 text-center text-ink-3">No students found.</p>}
      </Card>
    </div>
  );
}
