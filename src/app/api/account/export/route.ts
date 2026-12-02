import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Everything stored about the signed-in account, as a JSON download (data portability). */
export async function GET() {
  const v = await getViewer();
  if (!v) return NextResponse.json({ error: "signed out" }, { status: 401 });
  const supabase = await createClient();
  const [student, orders, enrolments, progress, labState, requests] = await Promise.all([
    supabase.from("students").select("*").eq("user_id", v.id).maybeSingle(),
    supabase.from("orders").select("id, grade, academic_year, amount_paise, status, receipt_no, method, paid_at, created_at").eq("user_id", v.id),
    supabase.from("enrolments").select("grade, academic_year, valid_from, valid_until, source").eq("user_id", v.id),
    supabase.from("progress").select("grade, item, first_seen").eq("user_id", v.id),
    supabase.from("lab_state").select("grade, data, updated_at").eq("user_id", v.id),
    supabase.from("data_requests").select("kind, status, created_at").eq("user_id", v.id),
  ]);
  const body = {
    exported_at: new Date().toISOString(),
    account: { email: v.email, role: v.role },
    student: student.data, orders: orders.data, enrolments: enrolments.data,
    progress: progress.data, saved_lab_work: labState.data, privacy_requests: requests.data,
    note: "Camera video, photos and face prints are never stored on our servers, so they are not in this file.",
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="bitworks-my-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
