import type { Metadata } from "next";
import { adminDb } from "@/lib/admin-db";
import { GRADES } from "@/lib/config";
import { formatDate } from "@/lib/academic-year";
import { Badge, Button, Card } from "@/components/ui";
import { createCoupon, toggleCoupon } from "../actions";

export const metadata: Metadata = { title: "Coupons" };

export default async function CouponsPage() {
  const db = await adminDb();
  const { data } = await db.from("coupons").select("*").order("created_at", { ascending: false });
  return (
    <div>
      <h1 className="text-3xl font-bold">Coupons</h1>
      <p className="mt-1 text-ink-2">For schools, scholarships and offers. A 100% coupon activates access without payment.</p>
      <Card className="mt-6 p-6">
        <h2 className="font-bold">New coupon</h2>
        <form action={createCoupon} className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <label className="flex flex-col gap-1 text-sm font-semibold sm:col-span-2">Code<input name="code" required pattern="[A-Za-z0-9_-]{3,30}" className="input uppercase" placeholder="DPS2026" /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">% off<input name="percent_off" type="number" min={1} max={100} required className="input" /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">Class<select name="grade" className="input"><option value="">Any</option>{GRADES.map((g) => <option key={g} value={g}>{g}</option>)}</select></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">Max uses<input name="max_uses" type="number" min={1} className="input" /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">Valid until<input name="valid_until" type="date" className="input" /></label>
          <div className="sm:col-span-3 lg:col-span-6"><Button>Create coupon</Button></div>
        </form>
      </Card>
      <Card className="mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-sunk text-left text-ink-3"><tr><th className="px-4 py-3 font-medium">Code</th><th className="px-4 py-3 font-medium">Discount</th><th className="px-4 py-3 font-medium">Class</th><th className="px-4 py-3 font-medium">Used</th><th className="px-4 py-3 font-medium">Valid until</th><th className="px-4 py-3" /></tr></thead>
          <tbody className="divide-y divide-line">
            {(data ?? []).map((c) => (
              <tr key={c.code}>
                <td className="px-4 py-3 font-mono font-semibold">{c.code} {!c.active && <Badge color="#7b7a96">off</Badge>}</td>
                <td className="px-4 py-3">{c.percent_off}%</td><td className="px-4 py-3">{c.grade ?? "Any"}</td>
                <td className="px-4 py-3">{c.used_count}{c.max_uses ? ` / ${c.max_uses}` : ""}</td>
                <td className="px-4 py-3">{c.valid_until ? formatDate(c.valid_until) : "—"}</td>
                <td className="px-4 py-3 text-right">
                  <form action={toggleCoupon}><input type="hidden" name="code" value={c.code} /><input type="hidden" name="active" value={String(!c.active)} />
                    <Button size="sm" variant="ghost">{c.active ? "Disable" : "Enable"}</Button></form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data?.length && <p className="p-8 text-center text-ink-3">No coupons yet.</p>}
      </Card>
    </div>
  );
}
