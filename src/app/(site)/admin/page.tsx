import type { Metadata } from "next";
import Link from "next/link";
import { adminDb } from "@/lib/admin-db";
import { classMeta, formatINR, GRADES } from "@/lib/config";
import { academicYear, daysAgoISO, formatDate } from "@/lib/academic-year";
import { Card } from "@/components/ui";
import { labHref } from "@/lib/labs";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHome() {
  const db = await adminDb();
  const ay = academicYear().label;
  const since = daysAgoISO(30);
  const [{ data: students }, { data: enrol }, { data: paid }, { count: openReq }, { data: recent }] = await Promise.all([
    db.from("students").select("grade"),
    db.from("enrolments").select("grade").eq("academic_year", ay).eq("revoked", false),
    db.from("orders").select("amount_paise, paid_at, grade").eq("status", "paid").eq("academic_year", ay),
    db.from("data_requests").select("id", { count: "exact", head: true }).eq("status", "open"),
    db.from("students").select("user_id, first_name, last_name, grade, school_name, created_at").order("created_at", { ascending: false }).limit(8),
  ]);
  const revenue = (paid ?? []).reduce((a, o) => a + o.amount_paise, 0);
  const last30 = (paid ?? []).filter((o) => o.paid_at && o.paid_at >= since).reduce((a, o) => a + o.amount_paise, 0);
  const byGrade = (rows: { grade: number }[] | null, g: number) => (rows ?? []).filter((r) => r.grade === g).length;
  const maxStudents = Math.max(1, ...GRADES.map((g) => byGrade(students, g)));

  return (
    <div>
      <h1 className="text-3xl font-bold">Overview</h1>
      <p className="mt-1 text-ink-2">Academic year {ay}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Registered students", students?.length ?? 0],
          ["Paid enrolments", enrol?.length ?? 0],
          [`Revenue ${ay}`, formatINR(revenue)],
          ["Last 30 days", formatINR(last30)],
        ].map(([l, v]) => (
          <Card key={String(l)} className="p-5"><p className="text-sm text-ink-2">{l}</p><p className="mt-1 font-display text-3xl font-bold">{v}</p></Card>
        ))}
      </div>
      {!!openReq && <p className="mt-4 text-sm"><Link href="/admin/requests" className="font-semibold text-bad hover:underline">{openReq} open privacy request(s) need attention →</Link></p>}

      <Card className="mt-8 p-6">
        <h2 className="font-bold">Class labs</h2>
        <p className="mt-1 text-sm text-ink-2">As an admin you can open every class without paying. Your work in the labs is saved to your account.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {GRADES.map((g) => (
            <li key={g} className="rounded-2xl border border-line p-4">
              <p className="font-semibold"><span aria-hidden>{classMeta[g].emoji}</span> Class {g}</p>
              <p className="text-xs text-ink-3">{classMeta[g].lab}</p>
              <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm font-semibold">
                <a href={labHref(g)} className="text-brand hover:underline">Open lab</a>
                <Link href={`/learn/${g}`} className="text-ink-2 hover:text-brand">Lesson plan</Link>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-bold">Students by class</h2>
          <ul className="mt-5 space-y-4">
            {GRADES.map((g) => {
              const total = byGrade(students, g), paidN = byGrade(enrol, g);
              return (
                <li key={g}>
                  <div className="mb-1 flex justify-between text-sm"><span className="font-semibold">Class {g}</span><span className="text-ink-2">{paidN} paid / {total} registered</span></div>
                  <div className="relative h-3 overflow-hidden rounded-full bg-sunk" role="img" aria-label={`Class ${g}: ${paidN} paid of ${total}`}>
                    <div className="absolute inset-y-0 left-0 rounded-full opacity-35" style={{ width: `${(total / maxStudents) * 100}%`, background: classMeta[g].color }} />
                    <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(paidN / maxStudents) * 100}%`, background: classMeta[g].color }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card className="p-6">
          <h2 className="font-bold">Newest registrations</h2>
          <ul className="mt-4 divide-y divide-line">
            {(recent ?? []).map((s) => (
              <li key={s.user_id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <Link href={`/admin/students/${s.user_id}`} className="font-semibold hover:text-brand">{s.first_name} {s.last_name}</Link>
                <span className="truncate text-ink-2">Class {s.grade} · {s.school_name}</span>
                <span className="shrink-0 text-ink-3">{formatDate(s.created_at.slice(0, 10))}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
