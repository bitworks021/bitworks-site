"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgePercent, Check, Loader2, Lock, ShieldCheck } from "lucide-react";
import { Alert, Button, Card } from "@/components/ui";
import { formatINR, PAY_LATER } from "@/lib/config";

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
declare global {
  interface Window { Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: { error: { description: string } }) => void) => void } }
}

function loadRazorpay() {
  return new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

/**
 * Order summary + coupon + Razorpay payment. Used for class labs (/checkout/N) and
 * for catalog courses (/courses/<slug>/checkout); the API endpoints are passed in.
 */
export function CheckoutClient(p: {
  color: string; listPrice: number; lineLabel: string;
  details: [string, string][]; perks: string[];
  quoteUrl: string; orderUrl: string; orderBody: Record<string, unknown>; verifyUrl: string; successHref: string; paymentsOpen: boolean;
}) {
  const router = useRouter();
  const [coupon, setCoupon] = useState("");
  const [applied, setApplied] = useState<{ code: string; discount: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<"coupon" | "pay" | "verify" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const amount = Math.max(0, p.listPrice - (applied?.discount ?? 0));

  const closed = !p.paymentsOpen && amount > 0;   // a free course or a 100% coupon needs no payment

  useEffect(() => { if (p.paymentsOpen) loadRazorpay(); }, [p.paymentsOpen]);

  async function applyCoupon() {
    if (!coupon.trim()) return;
    setBusy("coupon"); setCouponMsg(null);
    const r = await fetch(`${p.quoteUrl}&coupon=${encodeURIComponent(coupon.trim())}`).then((r) => r.json()).catch(() => null);
    setBusy(null);
    if (!r || r.couponError) { setApplied(null); setCouponMsg(r?.couponError ?? "Could not check the coupon."); return; }
    setApplied({ code: r.coupon, discount: r.discount });
  }

  async function pay() {
    setError(null); setBusy("pay");
    const res = await fetch(p.orderUrl, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...p.orderBody, coupon: applied?.code ?? null }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setBusy(null); setError(data.error ?? "Something went wrong."); return; }
    if (data.free) { router.push(p.successHref); router.refresh(); return; }

    if (!(await loadRazorpay()) || !window.Razorpay) { setBusy(null); setError("Could not load the payment window. Check your internet connection or disable ad-blockers."); return; }
    const rzp = new window.Razorpay({
      key: data.keyId,
      order_id: data.razorpayOrderId,
      amount: data.amount,
      currency: "INR",
      name: "BITworks AI Lab",
      description: data.description,
      prefill: data.prefill,
      notes: { student: data.student },
      theme: { color: "#1740e0" },
      modal: { ondismiss: () => setBusy(null), confirm_close: true },
      handler: async (r: RazorpayResponse) => {
        setBusy("verify");
        const v = await fetch(p.verifyUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(r) });
        const vd = await v.json().catch(() => ({}));
        if (v.ok) { router.push(p.successHref); router.refresh(); }
        else { setBusy(null); setError(vd.error ?? "We received your payment but could not confirm it yet. Refresh in a minute; access is activated automatically."); }
      },
    });
    rzp.on("payment.failed", (r) => { setBusy(null); setError(`Payment failed: ${r.error.description}. You have not been charged; please try again.`); });
    rzp.open();
  }

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
      <Card className="p-6 sm:p-8">
        <h2 className="text-lg font-bold">Order details</h2>
        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          {p.details.map(([k, v], i) => (
            <div key={k} className={i === p.details.length - 1 && p.details.length % 2 === 1 ? "sm:col-span-2" : ""}>
              <dt className="text-ink-3">{k}</dt><dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <ul className="mt-8 grid gap-2 text-sm text-ink-2 sm:grid-cols-2">
          {p.perks.map((t) => (
            <li key={t} className="flex items-center gap-2"><Check className="size-4 text-ok" /> {t}</li>
          ))}
        </ul>
      </Card>

      <Card className="h-fit p-6 lg:sticky lg:top-24" >
        <div className="h-1.5 -mx-6 -mt-6 mb-6 rounded-t-[18px]" style={{ background: p.color }} aria-hidden />
        <div className="flex gap-2">
          <label htmlFor="coupon" className="sr-only">Coupon code</label>
          <input id="coupon" value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} placeholder="Coupon code" className="input uppercase" maxLength={30} />
          <Button variant="secondary" onClick={applyCoupon} disabled={busy !== null || !coupon.trim()}>
            {busy === "coupon" ? <Loader2 className="size-4 animate-spin" /> : "Apply"}
          </Button>
        </div>
        {couponMsg && <p role="alert" className="mt-2 text-sm text-bad">{couponMsg}</p>}
        {applied && <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-ok"><BadgePercent className="size-4" /> {applied.code} applied</p>}

        <dl className="mt-6 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-ink-2">{p.lineLabel}</dt><dd>{formatINR(p.listPrice)}</dd></div>
          {applied && <div className="flex justify-between text-ok"><dt>Discount</dt><dd>−{formatINR(applied.discount)}</dd></div>}
          <div className="flex justify-between border-t border-line pt-3 text-lg font-bold"><dt>Total</dt><dd>{formatINR(amount)}</dd></div>
        </dl>
        <p className="mt-1 text-xs text-ink-3">Inclusive of applicable taxes</p>

        {error && <div className="mt-4"><Alert tone="bad">{error}</Alert></div>}
        {closed && <div className="mt-4"><Alert>{PAY_LATER} <Link href="/contact" className="font-semibold text-brand underline">Contact us</Link></Alert></div>}
        <Button size="lg" className="mt-6 w-full" onClick={pay} disabled={busy !== null || closed}>
          {busy === "pay" || busy === "verify" ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
          {busy === "verify" ? "Confirming payment…" : amount === 0 ? "Activate for free" : `Pay ${formatINR(amount)}`}
        </Button>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-ink-3"><ShieldCheck className="size-4" /> 256-bit secure checkout by Razorpay</p>
      </Card>
    </div>
  );
}
