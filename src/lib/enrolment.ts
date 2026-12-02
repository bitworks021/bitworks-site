import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { validityFor } from "@/lib/academic-year";

/**
 * Safety net after `fulfil_order` has run for a paid class order: make sure the student has the
 * enrolment for exactly the class and academic year of that order. Students may take several
 * classes, so this must not depend on the class they registered with. Safe to call more than once.
 */
export async function ensureClassEnrolment(orderId: string) {
  const db = createAdminClient();
  const { data: o } = await db.from("orders").select("user_id, grade, academic_year, status").eq("id", orderId).maybeSingle();
  if (!o || o.status !== "paid") return;
  const { data: existing } = await db.from("enrolments").select("id, revoked")
    .eq("user_id", o.user_id).eq("grade", o.grade).eq("academic_year", o.academic_year).maybeSingle();
  if (existing) return;                       // created by fulfil_order (or revoked on purpose by an admin)
  const v = validityFor(o.academic_year);
  await db.from("enrolments").insert({
    user_id: o.user_id, grade: o.grade, academic_year: o.academic_year,
    valid_from: v.validFrom, valid_until: v.validUntil, source: "payment", revoked: false,
  });
  await db.from("audit_log").insert({ actor: o.user_id, action: "enrolment.safety_net", target: orderId, details: { grade: o.grade, ay: o.academic_year } });
}
