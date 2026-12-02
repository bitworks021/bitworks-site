import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatINR, site } from "@/lib/config";
import { formatDate } from "@/lib/academic-year";
import { Logo } from "@/components/logo";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Receipt" };

export default async function ReceiptPage({ params }: PageProps<"/receipts/[id]">) {
  const { id } = await params;
  await requireViewer(`/receipts/${id}`);
  const supabase = await createClient();
  // RLS: a family can only read its own orders (admins can read all).
  const { data: o } = await supabase.from("orders").select("*, courses(title)").eq("id", id).eq("status", "paid").maybeSingle();
  if (!o) notFound();
  const { data: s } = await supabase.from("students").select("first_name, last_name, school_name, father_name, mother_name, guardian_name, parent_email, parent_phone, address_line1, address_line2, city, state, pincode").eq("user_id", o.user_id).maybeSingle();

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="no-print mb-4 flex justify-end"><PrintButton /></div>
      <article className="card p-8 sm:p-10">
        <header className="flex items-start justify-between gap-6 border-b border-line pb-6">
          <div className="flex items-center gap-3"><Logo size={40} /><div><p className="font-display text-xl font-bold">{site.name}</p><p className="text-xs text-ink-3">{site.legalEntity}</p></div></div>
          <div className="text-right"><p className="text-xs uppercase tracking-wider text-ink-3">Receipt</p><p className="font-mono font-semibold">{o.receipt_no}</p><p className="text-sm text-ink-2">{o.paid_at ? formatDate(o.paid_at.slice(0, 10)) : ""}</p></div>
        </header>
        <section className="grid gap-6 py-6 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-wider text-ink-3">Billed to</p>
            <p className="mt-1 font-semibold">{s?.father_name || s?.mother_name || s?.guardian_name}</p>
            <p className="text-ink-2">{s?.address_line1}{s?.address_line2 ? `, ${s.address_line2}` : ""}</p>
            <p className="text-ink-2">{s?.city}, {s?.state} {s?.pincode}</p>
            <p className="text-ink-2">{s?.parent_email} · +91 {s?.parent_phone}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-ink-3">Student</p>
            <p className="mt-1 font-semibold">{s?.first_name} {s?.last_name}</p>
            <p className="text-ink-2">{s?.school_name}</p>
          </div>
        </section>
        <table className="w-full text-sm">
          <thead><tr className="border-y border-line text-left text-ink-3"><th className="py-2 font-medium">Description</th><th className="py-2 text-right font-medium">Amount</th></tr></thead>
          <tbody>
            <tr><td className="py-3">{(o.courses as { title: string } | null)?.title}, academic year {o.academic_year}</td><td className="py-3 text-right">{formatINR(o.list_price_paise)}</td></tr>
            {o.discount_paise > 0 && <tr><td className="py-1 text-ok">Discount ({o.coupon_code})</td><td className="py-1 text-right text-ok">−{formatINR(o.discount_paise)}</td></tr>}
            <tr className="border-t border-line font-bold"><td className="py-3">Total paid</td><td className="py-3 text-right">{formatINR(o.amount_paise)}</td></tr>
          </tbody>
        </table>
        <footer className="mt-6 border-t border-line pt-4 text-xs text-ink-3">
          Paid via Razorpay{o.method ? ` (${o.method})` : ""} · Payment ID {o.razorpay_payment_id ?? "—"}. This is a computer-generated receipt. For a GST invoice, contact {site.supportEmail}.
        </footer>
      </article>
    </div>
  );
}
