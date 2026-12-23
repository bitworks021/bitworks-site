import { NextResponse, type NextRequest } from "next/server";
import { getViewer } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { academicYear } from "@/lib/academic-year";

const COLS = ["first_name", "last_name", "grade", "date_of_birth", "gender", "school_name", "school_board", "school_city", "section", "roll_number",
  "father_name", "mother_name", "guardian_name", "parent_phone", "alt_phone", "parent_email", "address_line1", "address_line2", "city", "district",
  "state", "pincode", "camera_consent", "updates_opt_in", "created_at"] as const;

// Quote every cell and neutralise spreadsheet formulas (CSV injection).
const cell = (v: unknown) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(request: NextRequest) {
  const v = await getViewer();
  if (!v || v.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const db = createAdminClient();
  const g = request.nextUrl.searchParams.get("grade");
  let q = db.from("students").select([...COLS, "user_id"].join(",")).order("grade").order("first_name");
  if (g && ["3", "4", "5", "6", "7", "8"].includes(g)) q = q.eq("grade", Number(g));
  const [{ data }, { data: enrol }] = await Promise.all([q, db.from("enrolments").select("user_id").eq("academic_year", academicYear().label).eq("revoked", false)]);
  const paid = new Set((enrol ?? []).map((e) => e.user_id));
  const rows = ((data ?? []) as unknown as Record<string, unknown>[]).map((r) => [...COLS.map((c) => cell(r[c])), cell(paid.has(r.user_id as string) ? "yes" : "no")].join(","));
  const csv = "﻿" + [[...COLS, "paid_this_year"].map(cell).join(","), ...rows].join("\r\n");
  await db.from("audit_log").insert({ actor: v.id, action: "students.export", target: g ?? "all" });
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="students-${g ? "class-" + g : "all"}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
