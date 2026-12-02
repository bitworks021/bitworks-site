import type { Metadata } from "next";
import Link from "next/link";
import { adminDb } from "@/lib/admin-db";
import { formatDate } from "@/lib/academic-year";
import { Badge, Button, Card } from "@/components/ui";
import { closeRequest } from "../actions";

export const metadata: Metadata = { title: "Privacy requests" };

export default async function RequestsPage() {
  const db = await adminDb();
  const { data } = await db.from("data_requests").select("*").order("created_at", { ascending: false }).limit(100);
  return (
    <div>
      <h1 className="text-3xl font-bold">Privacy requests</h1>
      <p className="mt-1 text-ink-2">
        Deletion requests must be completed within a reasonable time (aim for 7 days). To delete an account, remove the user in
        Supabase → Authentication → Users. Their student record, progress and saved work are deleted automatically; payment records are kept without the link to the user.
      </p>
      <Card className="mt-6 divide-y divide-line">
        {(data ?? []).map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
            <div>
              <p><Badge color={r.status === "open" ? "#ef4444" : "#10b981"}>{r.status}</Badge> <strong className="ml-1">{r.kind}</strong> · {formatDate(r.created_at.slice(0, 10))}</p>
              {r.note && <p className="mt-1 text-ink-2">“{r.note}”</p>}
              {r.user_id && <Link href={`/admin/students/${r.user_id}`} className="text-brand">View student</Link>}
            </div>
            {r.status === "open" && (
              <div className="flex gap-2">
                <form action={closeRequest}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="done" /><Button size="sm" variant="soft">Mark done</Button></form>
                <form action={closeRequest}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="rejected" /><Button size="sm" variant="ghost">Reject</Button></form>
              </div>
            )}
          </div>
        ))}
        {!data?.length && <p className="p-8 text-center text-ink-3">No requests.</p>}
      </Card>
    </div>
  );
}
