import type { Metadata } from "next";
import { adminDb } from "@/lib/admin-db";
import { GRADES } from "@/lib/config";
import { getSchools } from "@/lib/schools";
import { formatDate } from "@/lib/academic-year";
import { Button, Card } from "@/components/ui";
import { deleteAnnouncement, postAnnouncement } from "../actions";

export const metadata: Metadata = { title: "Announcements" };

export default async function AnnouncementsPage() {
  const db = await adminDb();
  const [{ data }, schools] = await Promise.all([
    db.from("announcements").select("*").order("created_at", { ascending: false }).limit(50),
    getSchools(),
  ]);
  const schoolName = new Map(schools.map((x) => [x.key, x.name]));
  return (
    <div>
      <h1 className="text-3xl font-bold">Announcements</h1>
      <p className="mt-1 text-ink-2">Shown on student dashboards. Choose a class and a school, or send to everyone.</p>
      <Card className="mt-6 p-6">
        <form action={postAnnouncement} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_180px_220px]">
            <label className="flex flex-col gap-1 text-sm font-semibold">Title<input name="title" required minLength={3} maxLength={120} className="input" /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Audience<select name="grade" className="input"><option value="">Everyone</option>{GRADES.map((g) => <option key={g} value={g}>Class {g}</option>)}</select></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">School<select name="school" className="input"><option value="">All schools</option>{schools.map((x) => <option key={x.key} value={x.name}>{x.name}</option>)}</select></label>
          </div>
          <label className="flex flex-col gap-1 text-sm font-semibold">Message<textarea name="body" required minLength={3} maxLength={2000} rows={4} className="input" /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="pinned" className="size-[18px] accent-[var(--brand)]" /> Pin to top</label>
          <div><Button>Post announcement</Button></div>
        </form>
      </Card>
      <ul className="mt-6 space-y-3">
        {(data ?? []).map((a) => (
          <li key={a.id} className="card flex items-start justify-between gap-4 p-5">
            <div>
              <p className="font-semibold">{a.pinned && "📌 "}{a.title}</p>
              <p className="mt-1 whitespace-pre-line text-sm text-ink-2">{a.body}</p>
              <p className="mt-2 text-xs text-ink-3">{a.grade ? `Class ${a.grade}` : "Every class"} · {a.school_key ? schoolName.get(a.school_key) ?? a.school_key : "All schools"} · {formatDate(a.created_at.slice(0, 10))}</p>
            </div>
            <form action={deleteAnnouncement}><input type="hidden" name="id" value={a.id} /><Button size="sm" variant="ghost" className="text-bad">Delete</Button></form>
          </li>
        ))}
      </ul>
    </div>
  );
}
