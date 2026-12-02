import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { validityFor } from "@/lib/academic-year";
import { ensureClassEnrolment } from "@/lib/enrolment";

/**
 * Razorpay webhook (backup path). If the browser closes before /api/checkout/verify
 * runs, this still activates access. Configure events: payment.captured, order.paid, payment.failed.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!signature || !verifyWebhookSignature(raw, signature)) return NextResponse.json({ error: "bad signature" }, { status: 400 });

  const event = JSON.parse(raw) as {
    event: string;
    payload: { payment?: { entity: { id: string; order_id: string; method?: string; error_description?: string } } };
  };
  const p = event.payload.payment?.entity;
  if (!p?.order_id) return NextResponse.json({ ok: true });

  const admin = createAdminClient();
  const { data: order } = await admin.from("orders").select("id, academic_year, status").eq("razorpay_order_id", p.order_id).maybeSingle();
  if (!order) return handleCourseOrder(event.event, p);   // a catalog course, or not ours

  if (event.event === "payment.captured" || event.event === "order.paid") {
    const v = validityFor(order.academic_year);
    const { error } = await admin.rpc("fulfil_order", {
      p_order_id: order.id, p_payment_id: p.id, p_method: p.method ?? null, p_valid_from: v.validFrom, p_valid_until: v.validUntil,
    });
    if (error) return NextResponse.json({ error: "fulfil failed" }, { status: 500 }); // Razorpay retries
    await ensureClassEnrolment(order.id);
  } else if (event.event === "payment.failed" && order.status === "created") {
    await admin.from("orders").update({ status: "failed", failure_reason: (p.error_description ?? "").slice(0, 300) }).eq("id", order.id);
  }
  return NextResponse.json({ ok: true });
}

/** Same backup path for catalog courses (course_orders). */
async function handleCourseOrder(eventName: string, p: { id: string; order_id: string; method?: string; error_description?: string }) {
  const admin = createAdminClient();
  const { data: order, error: lookupError } = await admin.from("course_orders").select("id, status").eq("razorpay_order_id", p.order_id).maybeSingle();
  if (lookupError || !order) return NextResponse.json({ ok: true }); // not ours
  if (eventName === "payment.captured" || eventName === "order.paid") {
    const { error } = await admin.rpc("fulfil_course_order", { p_order_id: order.id, p_payment_id: p.id, p_method: p.method ?? null });
    if (error) return NextResponse.json({ error: "fulfil failed" }, { status: 500 }); // Razorpay retries
  } else if (eventName === "payment.failed" && order.status === "created") {
    await admin.from("course_orders").update({ status: "failed", failure_reason: (p.error_description ?? "").slice(0, 300) }).eq("id", order.id);
  }
  return NextResponse.json({ ok: true });
}
