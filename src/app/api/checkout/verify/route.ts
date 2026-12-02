import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchRazorpayPayment, verifyCheckoutSignature } from "@/lib/razorpay";
import { validityFor } from "@/lib/academic-year";
import { ensureClassEnrolment } from "@/lib/enrolment";

const Body = z.object({
  razorpay_order_id: z.string().min(5).max(64),
  razorpay_payment_id: z.string().min(5).max(64),
  razorpay_signature: z.string().min(10).max(256),
});

/** Called by the browser right after Razorpay Checkout succeeds. */
export async function POST(request: NextRequest) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "signed out" }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

  if (!verifyCheckoutSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
    return NextResponse.json({ error: "Payment could not be verified." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: order } = await admin.from("orders").select("id, user_id, academic_year, status")
    .eq("razorpay_order_id", razorpay_order_id).maybeSingle();
  if (!order || order.user_id !== viewer.id) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const payment = await fetchRazorpayPayment(razorpay_payment_id);
  if (payment && payment.order_id !== razorpay_order_id) return NextResponse.json({ error: "Payment does not match the order." }, { status: 400 });

  const v = validityFor(order.academic_year);
  const { error } = await admin.rpc("fulfil_order", {
    p_order_id: order.id, p_payment_id: razorpay_payment_id, p_method: payment?.method ?? null,
    p_valid_from: v.validFrom, p_valid_until: v.validUntil,
  });
  if (error) return NextResponse.json({ error: "Payment received but access could not be activated. Our team has been notified." }, { status: 500 });
  await ensureClassEnrolment(order.id);
  return NextResponse.json({ ok: true, orderId: order.id });
}
