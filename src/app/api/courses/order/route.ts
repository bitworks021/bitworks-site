import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { quoteCourse } from "@/lib/pricing";
import { createAdminClient } from "@/lib/supabase/admin";
import { createRazorpayOrder } from "@/lib/razorpay";
import { env } from "@/lib/env";
import { PAY_LATER } from "@/lib/config";

const Body = z.object({ courseId: z.string().uuid(), coupon: z.string().max(30).optional().nullable() });

/** Starts the payment for a catalog course that is not a class lab. */
export async function POST(request: NextRequest) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (viewer.role !== "student" || !viewer.student) return NextResponse.json({ error: "Only registered students can enrol in a course." }, { status: 403 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const { courseId } = parsed.data;

  const admin = createAdminClient();
  const { data: existing } = await admin.from("course_enrolments").select("id").eq("user_id", viewer.id).eq("course_id", courseId).maybeSingle();
  if (existing) return NextResponse.json({ error: "You are already enrolled in this course." }, { status: 409 });

  const q = await quoteCourse(courseId, parsed.data.coupon);   // price always comes from the database
  if (!q) return NextResponse.json({ error: "This course is not available right now." }, { status: 404 });
  if (q.couponError) return NextResponse.json({ error: q.couponError }, { status: 400 });
  if (q.amount > 0 && !env.paymentsOpen()) return NextResponse.json({ error: PAY_LATER }, { status: 503 });

  const { data: order, error } = await admin.from("course_orders").insert({
    user_id: viewer.id, course_id: courseId, list_price_paise: q.listPrice,
    discount_paise: q.discount, amount_paise: q.amount, coupon_code: q.coupon,
  }).select("id").single();
  if (error || !order) return NextResponse.json({ error: "Could not start the payment. Please try again." }, { status: 500 });

  // Free course or 100% coupon: no payment needed.
  if (q.amount === 0) {
    const { error: fe } = await admin.rpc("fulfil_course_order", { p_order_id: order.id, p_payment_id: null, p_method: q.coupon ? "coupon" : "free" });
    if (fe) return NextResponse.json({ error: "Could not complete the enrolment." }, { status: 500 });
    await admin.from("audit_log").insert({ actor: viewer.id, action: "course.enrol_free", target: courseId, details: { order: order.id } });
    return NextResponse.json({ free: true, orderId: order.id });
  }

  try {
    const rz = await createRazorpayOrder({
      amount: q.amount,
      receipt: order.id.slice(0, 40),
      notes: { course_order_id: order.id, user_id: viewer.id, course_id: courseId },
    });
    await admin.from("course_orders").update({ razorpay_order_id: rz.id }).eq("id", order.id);
    const s = viewer.student;
    return NextResponse.json({
      orderId: order.id,
      razorpayOrderId: rz.id,
      keyId: env.razorpayKeyId(),
      amount: q.amount,
      currency: "INR",
      description: q.title,
      prefill: { name: [s.father_name, s.mother_name, s.guardian_name].find((x) => x) ?? "", email: s.parent_email, contact: s.parent_phone },
      student: `${s.first_name} ${s.last_name}`,
    });
  } catch (e) {
    await admin.from("course_orders").update({ status: "failed", failure_reason: String(e).slice(0, 300) }).eq("id", order.id);
    return NextResponse.json({ error: "The payment service is not reachable. Please try again in a minute." }, { status: 502 });
  }
}
