import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { classMeta, GRADES, type Grade } from "@/lib/config";
import { LABS, labHref } from "@/lib/labs";
import { academicYear, formatDate } from "@/lib/academic-year";
import { Alert, Badge, Button, Card, PageTitle, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Teacher" };

async function post(form: FormData) {
  "use server";
  const v = await requireRole(["teacher", "admin"], "/teacher");
  const a = z.object({
    grade: z.coerce.number().int().min(4).max(8),
    school_key: z.union([z.string().max(200).min(1), z.literal("").transform(() => null)]),
    title: z.string().trim().min(3).max(120), body: z.string().trim().min(3).max(2000),
  }).parse(Object.fromEntries(form.entries()));
  // A teacher posts only to a class they teach, at their own school.
  if (v.role === "teacher" && !(a.school_key && v.teacherAssignments.some((t) => t.school_key === a.school_key && t.grade === a.grade))) throw new Error("Not your class");
  const supabase = await createClient(); // RLS checks the same rule again
  await supabase.from("announcements").insert({ ...a, created_by: v.id });
  revalidatePath("/teacher");
}

type RosterRow = { user_id: string; first_name: string; last_name: string; school_name: string; section: string | null; roll_number: string | null; enrolled: boolean; progress_count: number; last_active: string | null };

/**
 * Students of one class at one school: those whose home class it is, plus anyone from that school
 * enrolled in it (students may take several classes). `schoolKey` null = every school (admins only).
 * Only call after checking the viewer may see this class. Names, school and progress only;
 * contact details stay private.
 */
async function roster(g: Grade, schoolKey: string | null): Promise<RosterRow[]> {
  const db = createAdminClient();
  const ay = academicYear().label, today = new Date().toISOString().slice(0, 10);
  const { data: enrol } = await db.from("enrolments").select("user_id, valid_from, valid_until, academic_year").eq("grade", g).eq("revoked", false);
  const active = new Set((enrol ?? []).filter((e) => e.valid_from <= today && today <= e.valid_until).map((e) => e.user_id));
  const enrolledIds = [...new Set((enrol ?? []).filter((e) => e.academic_year === ay || active.has(e.user_id)).map((e) => e.user_id))];
  const cols = "user_id, first_name, last_name, school_name, section, roll_number";
  const [{ data: home }, { data: others }, { data: prog }, { data: state }] = await Promise.all([
    (schoolKey ? db.from("students").select(cols).eq("grade", g).eq("school_key", schoolKey) : db.from("students").select(cols).eq("grade", g)),
    enrolledIds.length
      ? (schoolKey ? db.from("students").select(cols).in("user_id", enrolledIds).eq("school_key", schoolKey) : db.from("students").select(cols).in("user_id", enrolledIds))
      : Promise.resolve({ data: [] }),
    db.from("progress").select("user_id").eq("grade", g),
    db.from("lab_state").select("user_id, updated_at").eq("grade", g),
  ]);
  const count = new Map<string, number>();
  (prog ?? []).forEach((p) => count.set(p.user_id, (count.get(p.user_id) ?? 0) + 1));
  const last = new Map((state ?? []).map((r) => [r.user_id, r.updated_at as string]));
  const people = new Map([...(home ?? []), ...(others ?? [])].map((p) => [p.user_id, p]));
  return [...people.values()]
    .map((p) => ({ ...p, enrolled: active.has(p.user_id), progress_count: count.get(p.user_id) ?? 0, last_active: last.get(p.user_id) ?? null }))
    .sort((a, b) => `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`));
}

export default async function TeacherPage() {
  const v = await requireRole(["teacher", "admin"], "/teacher");
  // A teacher sees only the classes they teach at their school; admins see every class, all schools.
  const groups: { grade: Grade; schoolKey: string | null; schoolName: string | null }[] = v.role === "admin"
    ? GRADES.map((g) => ({ grade: g, schoolKey: null, schoolName: null }))
    : [...v.teacherAssignments].sort((a, b) => a.grade - b.grade || a.school_name.localeCompare(b.school_name))
        .map((t) => ({ grade: t.grade, schoolKey: t.school_key, schoolName: t.school_name }));
  const rosters = await Promise.all(groups.map(async (gr) => ({ ...gr, rows: await roster(gr.grade, gr.schoolKey) })));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <PageTitle eyebrow="Teacher" title="My classes">See each student&apos;s progress, open the lab in preview mode and post announcements. You see names, school and progress only; contact details stay private.</PageTitle>
      {!groups.length && <Alert tone="warn">No classes are assigned to you yet. Ask an administrator to add your school and classes.</Alert>}
      <div className="space-y-10">
        {rosters.map(({ grade, schoolKey, schoolName, rows }, i) => {
          const key = `${grade}-${i}`;
          const m = classMeta[grade], total = LABS[grade].total;
          const active = rows.filter((r) => r.enrolled);
          const avg = active.length ? Math.round(active.reduce((a, r) => a + r.progress_count, 0) / active.length) : 0;
          return (
            <section key={key} aria-labelledby={`c${key}`}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 id={`c${key}`} className="text-2xl font-bold"><span aria-hidden>{m.emoji}</span> Class {grade} <span className="text-lg font-semibold text-ink-2">· {schoolName ?? "all schools"}</span></h2>
                <a href={labHref(grade)} className={buttonClass("secondary", "sm")}>{LABS[grade].delivery === "download" ? "Download lab" : "Open lab (preview)"}</a>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <Card className="p-4"><p className="text-sm text-ink-2">Students</p><p className="text-2xl font-bold">{rows.length}</p></Card>
                <Card className="p-4"><p className="text-sm text-ink-2">With access</p><p className="text-2xl font-bold">{active.length}</p></Card>
                <Card className="p-4"><p className="text-sm text-ink-2">Average experiments opened</p><p className="text-2xl font-bold">{avg} <span className="text-sm font-normal text-ink-3">/ {total}</span></p></Card>
              </div>
              <Card className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="bg-sunk text-left text-ink-3"><tr><th className="px-4 py-3 font-medium">Student</th><th className="px-4 py-3 font-medium">School / section</th><th className="px-4 py-3 font-medium">Progress</th><th className="px-4 py-3 font-medium">Last active</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((r) => (
                      <tr key={r.user_id}>
                        <td className="px-4 py-3 font-semibold">{r.first_name} {r.last_name} {!r.enrolled && <Badge color="#f59e0b">no access</Badge>}</td>
                        <td className="px-4 py-3 text-ink-2">{r.school_name}{r.section ? ` · ${r.section}` : ""}{r.roll_number ? ` · #${r.roll_number}` : ""}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="h-2 w-32 overflow-hidden rounded-full bg-sunk"><div className="h-full rounded-full" style={{ width: `${Math.min(100, (r.progress_count / total) * 100)}%`, background: m.color }} /></div>
                            <span className="text-ink-2">{r.progress_count}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-ink-2">{r.last_active ? formatDate(r.last_active.slice(0, 10)) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!rows.length && <p className="p-6 text-center text-ink-3">No students from {schoolName ?? "any school"} in this class yet.</p>}
              </Card>
              <Card className="mt-4 p-5">
                <h3 className="font-bold">Post to Class {grade}{schoolName ? ` at ${schoolName}` : " (all schools)"}</h3>
                <form action={post} className="mt-3 grid gap-3">
                  <input type="hidden" name="grade" value={grade} />
                  <input type="hidden" name="school_key" value={schoolKey ?? ""} />
                  <label className="sr-only" htmlFor={`t${key}`}>Title</label>
                  <input id={`t${key}`} name="title" required minLength={3} maxLength={120} placeholder="Title" className="input" />
                  <label className="sr-only" htmlFor={`b${key}`}>Message</label>
                  <textarea id={`b${key}`} name="body" required minLength={3} maxLength={2000} rows={3} placeholder="Message to students" className="input" />
                  <div><Button size="sm">Post</Button></div>
                </form>
              </Card>
            </section>
          );
        })}
      </div>
    </div>
  );
}
