import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchRazorpayPayment, verifyCheckoutSignature } from "@/lib/razorpay";

const Body = z.object({
  razorpay_order_id: z.string().min(5).max(64),
  razorpay_payment_id: z.string().min(5).max(64),
  razorpay_signature: z.string().min(10).max(256),
});

/** Called by the browser right after Razorpay Checkout succeeds for a catalog course. */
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
  const { data: order } = await admin.from("course_orders").select("id, user_id, course_id")
    .eq("razorpay_order_id", razorpay_order_id).maybeSingle();
  if (!order || order.user_id !== viewer.id) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const payment = await fetchRazorpayPayment(razorpay_payment_id);
  if (payment && payment.order_id !== razorpay_order_id) return NextResponse.json({ error: "Payment does not match the order." }, { status: 400 });

  const { error } = await admin.rpc("fulfil_course_order", {
    p_order_id: order.id, p_payment_id: razorpay_payment_id, p_method: payment?.method ?? null,
  });
  if (error) return NextResponse.json({ error: "Payment received but the enrolment could not be completed. Our team has been notified." }, { status: 500 });
  return NextResponse.json({ ok: true, orderId: order.id, courseId: order.course_id });
}
