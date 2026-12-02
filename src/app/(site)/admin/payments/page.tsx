import type { Metadata } from "next";
import Link from "next/link";
import { adminDb } from "@/lib/admin-db";
import { formatINR } from "@/lib/config";
import { Badge, Card } from "@/components/ui";

export const metadata: Metadata = { title: "Payments" };
const COLORS: Record<string, string> = { paid: "#10b981", failed: "#ef4444", created: "#7b7a96", refunded: "#f59e0b" };

export default async function PaymentsPage({ searchParams }: PageProps<"/admin/payments">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" && ["paid", "failed", "created", "refunded"].includes(sp.status) ? sp.status : null;
  const db = await adminDb();
  let q = db.from("orders").select("id, user_id, grade, academic_year, amount_paise, coupon_code, status, receipt_no, method, razorpay_payment_id, created_at, failure_reason")
    .order("created_at", { ascending: false }).limit(300);
  if (status) q = q.eq("status", status);
  const { data } = await q;
  const ids = [...new Set((data ?? []).map((o) => o.user_id).filter(Boolean))] as string[];
  const { data: studs } = ids.length ? await db.from("students").select("user_id, first_name, last_name").in("user_id", ids) : { data: [] };
  const names = new Map((studs ?? []).map((s) => [s.user_id, `${s.first_name} ${s.last_name}`]));
  return (
    <div>
      <h1 className="text-3xl font-bold">Payments</h1>
      <nav className="mt-4 flex gap-2 text-sm" aria-label="Filter by status">
        {[null, "paid", "created", "failed", "refunded"].map((s) => (
          <Link key={s ?? "all"} href={s ? `?status=${s}` : "?"} className={`rounded-full px-3 py-1.5 font-medium ${status === s ? "bg-brand text-white" : "bg-elev text-ink-2 hover:text-ink"}`}>{s ?? "All"}</Link>
        ))}
      </nav>
      <Card className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-sunk text-left text-ink-3"><tr>
            <th className="px-4 py-3 font-medium">Date</th><th className="px-4 py-3 font-medium">Student</th><th className="px-4 py-3 font-medium">Class</th>
            <th className="px-4 py-3 font-medium">Amount</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Reference</th></tr></thead>
          <tbody className="divide-y divide-line">
            {(data ?? []).map((o) => {
              return (
                <tr key={o.id}>
                  <td className="px-4 py-3 text-ink-2">{new Date(o.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</td>
                  <td className="px-4 py-3">{o.user_id ? <Link href={`/admin/students/${o.user_id}`} className="font-semibold hover:text-brand">{names.get(o.user_id) ?? "—"}</Link> : "deleted user"}</td>
                  <td className="px-4 py-3">{o.grade} · {o.academic_year}</td>
                  <td className="px-4 py-3">{formatINR(o.amount_paise)}{o.coupon_code && <span className="block text-xs text-ink-3">{o.coupon_code}</span>}</td>
                  <td className="px-4 py-3"><Badge color={COLORS[o.status]}>{o.status}</Badge>{o.failure_reason && <span className="block max-w-48 truncate text-xs text-ink-3" title={o.failure_reason}>{o.failure_reason}</span>}</td>
                  <td className="px-4 py-3 font-mono text-xs">{o.status === "paid" ? <Link href={`/receipts/${o.id}`} className="text-brand">{o.receipt_no}</Link> : null}<span className="block text-ink-3">{o.razorpay_payment_id ?? ""} {o.method ?? ""}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!data?.length && <p className="p-8 text-center text-ink-3">No payments yet.</p>}
      </Card>
      <p className="mt-3 text-xs text-ink-3">Refunds are issued from the Razorpay dashboard.</p>
    </div>
  );
}
