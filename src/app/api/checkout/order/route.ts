import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { isGrade, PAY_LATER, type Grade } from "@/lib/config";
import { quote } from "@/lib/pricing";
import { purchaseYear, validityFor } from "@/lib/academic-year";
import { createAdminClient } from "@/lib/supabase/admin";
import { createRazorpayOrder } from "@/lib/razorpay";
import { env } from "@/lib/env";
import { ensureClassEnrolment } from "@/lib/enrolment";

const Body = z.object({ grade: z.number().int(), coupon: z.string().max(30).optional().nullable() });

export async function POST(request: NextRequest) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (viewer.role !== "student" || !viewer.student) return NextResponse.json({ error: "Only registered students can buy a class." }, { status: 403 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const grade = parsed.data.grade as Grade;

  // A student may buy any class lab (several classes are allowed); it must be a real class.
  if (!isGrade(grade)) return NextResponse.json({ error: "Unknown class." }, { status: 400 });

  const ay = purchaseYear();
  const admin = createAdminClient();
  const { data: existing } = await admin.from("enrolments").select("id")
    .eq("user_id", viewer.id).eq("grade", grade).eq("academic_year", ay.label).eq("revoked", false).maybeSingle();
  if (existing) return NextResponse.json({ error: "You already have access for this academic year." }, { status: 409 });

  const q = await quote(grade, parsed.data.coupon);
  if (!q) return NextResponse.json({ error: "This class is not available right now." }, { status: 404 });
  if (q.couponError) return NextResponse.json({ error: q.couponError }, { status: 400 });
  if (q.amount > 0 && !env.paymentsOpen()) return NextResponse.json({ error: PAY_LATER }, { status: 503 });

  const { data: order, error } = await admin.from("orders").insert({
    user_id: viewer.id, grade, academic_year: ay.label, list_price_paise: q.listPrice,
    discount_paise: q.discount, amount_paise: q.amount, coupon_code: q.coupon,
  }).select("id").single();
  if (error || !order) return NextResponse.json({ error: "Could not start the payment. Please try again." }, { status: 500 });

  // 100% coupon: no payment needed.
  if (q.amount === 0) {
    const v = validityFor(ay.label);
    const { error: fe } = await admin.rpc("fulfil_order", {
      p_order_id: order.id, p_payment_id: null, p_method: "coupon", p_valid_from: v.validFrom, p_valid_until: v.validUntil,
    });
    if (fe) return NextResponse.json({ error: "Could not apply the coupon." }, { status: 500 });
    await ensureClassEnrolment(order.id);
    return NextResponse.json({ free: true, orderId: order.id });
  }

  try {
    const rz = await createRazorpayOrder({
      amount: q.amount,
      receipt: order.id.slice(0, 40),
      notes: { order_id: order.id, user_id: viewer.id, grade: String(grade), academic_year: ay.label },
    });
    await admin.from("orders").update({ razorpay_order_id: rz.id }).eq("id", order.id);
    const s = viewer.student;
    return NextResponse.json({
      orderId: order.id,
      razorpayOrderId: rz.id,
      keyId: env.razorpayKeyId(),
      amount: q.amount,
      currency: "INR",
      description: `${q.title} · ${ay.label}`,
      prefill: { name: [s.father_name, s.mother_name, s.guardian_name].find((x) => x) ?? "", email: s.parent_email, contact: s.parent_phone },
      student: `${s.first_name} ${s.last_name}`,
    });
  } catch (e) {
    await admin.from("orders").update({ status: "failed", failure_reason: String(e).slice(0, 300) }).eq("id", order.id);
    return NextResponse.json({ error: "The payment service is not reachable. Please try again in a minute." }, { status: 502 });
  }
}
