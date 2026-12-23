import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { adminDb } from "@/lib/admin-db";
import { formatINR, GRADES } from "@/lib/config";
import { formatDate } from "@/lib/academic-year";
import { LABS } from "@/lib/labs";
import { Badge, Button, Card } from "@/components/ui";
import { changeClass, grantAccess, grantCourse, removeCourse, revokeAccess, setStudentSchool } from "../../actions";
import { getSchools } from "@/lib/schools";

export const metadata: Metadata = { title: "Student" };

export default async function StudentDetail({ params }: PageProps<"/admin/students/[id]">) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const db = await adminDb();
  const [{ data: s }, { data: enrol }, { data: orders }, { count }, { data: profile }, schools, { data: own }, { data: courses }, { data: courseOrders }] = await Promise.all([
    db.from("students").select("*").eq("user_id", id).maybeSingle(),
    db.from("enrolments").select("*").eq("user_id", id).order("created_at", { ascending: false }),
    db.from("orders").select("*").eq("user_id", id).order("created_at", { ascending: false }),
    db.from("progress").select("item", { count: "exact", head: true }).eq("user_id", id),
    db.from("profiles").select("email, role").eq("id", id).maybeSingle(),
    getSchools(),
    db.from("course_enrolments").select("id, course_id, source, created_at, catalog_courses(title)").eq("user_id", id).order("created_at", { ascending: false }),
    db.from("catalog_courses").select("id, title").is("grade", null).order("title"),
    db.from("course_orders").select("id, amount_paise, status, created_at, catalog_courses(title)").eq("user_id", id).order("created_at", { ascending: false }),
  ]);
  const titleOf = (r: { catalog_courses: unknown }) => (r.catalog_courses as { title: string } | null)?.title ?? "Course";
  const free = (courses ?? []).filter((c) => !own?.some((e) => e.course_id === c.id));
  if (!s) notFound();
  const row = (k: string, v: React.ReactNode) => <div><dt className="text-xs text-ink-3">{k}</dt><dd className="font-medium">{v || "—"}</dd></div>;

  return (
    <div className="space-y-6">
      <Link href="/admin/students" className="text-sm font-semibold text-brand hover:underline">← Students</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{s.first_name} {s.last_name}</h1>
          <p className="text-ink-2">Home class {s.grade} · {profile?.email} · registered {formatDate(s.created_at.slice(0, 10))}</p>
        </div>
        <Badge>{count ?? 0} / {LABS[s.grade as 4].total} experiments opened</Badge>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-bold">Details</h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
            {row("Date of birth", formatDate(s.date_of_birth))}{row("Gender", s.gender)}
            {row("School", `${s.school_name} (${s.school_board ?? "—"})`)}{row("School city", s.school_city)}
            {row("Section / roll", `${s.section ?? "—"} / ${s.roll_number ?? "—"}`)}{row("Registered by", s.registered_by)}
            {row("Father", s.father_name)}{row("Mother", s.mother_name)}{row("Guardian", s.guardian_name)}
            {row("Parent phone", `+91 ${s.parent_phone}`)}{row("Alt phone", s.alt_phone)}{row("Parent email", s.parent_email)}
            <div className="col-span-2">{row("Address", `${s.address_line1}${s.address_line2 ? ", " + s.address_line2 : ""}, ${s.city}${s.district ? ", " + s.district : ""}, ${s.state} ${s.pincode}`)}</div>
            {row("Parental consent", `${formatDate(s.consent_at.slice(0, 10))} (v${s.consent_version})`)}{row("Camera consent", s.camera_consent ? "Yes" : "No")}
          </dl>
        </Card>
        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="font-bold">Access</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {(enrol ?? []).map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 rounded-xl bg-sunk px-3 py-2">
                  <span>Class {e.grade} · {e.academic_year} · until {formatDate(e.valid_until)} · {e.source} {e.revoked && <Badge color="#ef4444">revoked</Badge>}</span>
                  {!e.revoked && <form action={revokeAccess}><input type="hidden" name="enrolment_id" value={e.id} /><Button size="sm" variant="ghost" className="text-bad">Revoke</Button></form>}
                </li>
              ))}
              {!enrol?.length && <li className="text-ink-3">No access yet.</li>}
            </ul>
            <form action={grantAccess} className="mt-4 flex flex-wrap items-center gap-2">
              <input type="hidden" name="user_id" value={id} />
              <label htmlFor="grant-grade" className="sr-only">Class</label>
              <select id="grant-grade" name="grade" defaultValue={s.grade} className="input w-36">{GRADES.map((g) => <option key={g} value={g}>Class {g}</option>)}</select>
              <Button size="sm" variant="soft">Grant access for this academic year (free)</Button>
            </form>
            <p className="mt-2 text-xs text-ink-3">A student can have access to several classes.</p>
            <h3 className="mt-6 font-bold">Other courses</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {(own ?? []).map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 rounded-xl bg-sunk px-3 py-2">
                  <span>{titleOf(e)} · since {formatDate(e.created_at.slice(0, 10))} · {e.source}</span>
                  <form action={removeCourse}><input type="hidden" name="enrolment_id" value={e.id} /><Button size="sm" variant="ghost" className="text-bad">Remove</Button></form>
                </li>
              ))}
              {!own?.length && <li className="text-ink-3">None yet.</li>}
            </ul>
            {free.length > 0 && (
              <form action={grantCourse} className="mt-4 flex flex-wrap items-center gap-2">
                <input type="hidden" name="user_id" value={id} />
                <label htmlFor="grant-course" className="sr-only">Course</label>
                <select id="grant-course" name="course_id" className="input w-60">{free.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
                <Button size="sm" variant="soft">Open this course</Button>
              </form>
            )}
            <p className="mt-2 text-xs text-ink-3">Use this when a family paid by cash or direct transfer.</p>
          </Card>
          <Card className="p-6">
            <h2 className="font-bold">School</h2>
            <p className="mt-1 text-sm text-ink-2">Teachers of this school see the student in their classes. Families cannot change it themselves.</p>
            <form action={setStudentSchool} className="mt-3 flex flex-wrap gap-2">
              <input type="hidden" name="user_id" value={id} />
              <label htmlFor="school_name" className="sr-only">School name</label>
              <input id="school_name" name="school_name" defaultValue={s.school_name} required minLength={2} maxLength={160} list="known-schools" className="input w-72" />
              <datalist id="known-schools">{schools.map((x) => <option key={x.key} value={x.name} />)}</datalist>
              <Button variant="secondary">Save</Button>
            </form>
          </Card>
          <Card className="p-6">
            <h2 className="font-bold">Change home class</h2>
            <p className="mt-1 text-sm text-ink-2">The class the student is in at school (shown on their profile). Access to classes they already have is kept.</p>
            <form action={changeClass} className="mt-3 flex gap-2">
              <input type="hidden" name="user_id" value={id} />
              <label htmlFor="grade" className="sr-only">Class</label>
              <select id="grade" name="grade" defaultValue={s.grade} className="input w-36">{GRADES.map((g) => <option key={g} value={g}>Class {g}</option>)}</select>
              <Button variant="secondary">Save</Button>
            </form>
          </Card>
          <Card className="p-6">
            <h2 className="font-bold">Payments</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {(orders ?? []).map((o) => (
                <li key={o.id} className="flex justify-between gap-3">
                  <span>{formatDate(o.created_at.slice(0, 10))} · Class {o.grade} · {formatINR(o.amount_paise)} {o.coupon_code && `(${o.coupon_code})`}</span>
                  <span>{o.status === "paid" ? <Link className="font-semibold text-brand" href={`/receipts/${o.id}`}>{o.receipt_no}</Link> : <Badge color={o.status === "failed" ? "#ef4444" : "#7b7a96"}>{o.status}</Badge>}</span>
                </li>
              ))}
              {(courseOrders ?? []).map((o) => (
                <li key={o.id} className="flex justify-between gap-3">
                  <span>{formatDate(o.created_at.slice(0, 10))} · {titleOf(o)} · {formatINR(o.amount_paise)}</span>
                  <Badge color={o.status === "paid" ? "#10b981" : o.status === "failed" ? "#ef4444" : "#7b7a96"}>{o.status}</Badge>
                </li>
              ))}
              {!orders?.length && !courseOrders?.length && <li className="text-ink-3">No orders.</li>}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
