import { NextResponse, type NextRequest } from "next/server";
import { getViewer, canAccessGrade } from "@/lib/auth";
import { isGrade, type Grade } from "@/lib/config";
import { LABS, MAX_STATE_BYTES } from "@/lib/labs";
import { createAdminClient } from "@/lib/supabase/admin";

async function save(request: NextRequest, ctx: RouteContext<"/api/lab-state/[grade]">) {
  const { grade: g } = await ctx.params;
  if (!isGrade(g)) return NextResponse.json({ error: "bad class" }, { status: 404 });
  const grade = Number(g) as Grade;

  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "signed out" }, { status: 401 });
  // Students (their paid classes) and admins (every class) save their work; teachers only preview.
  if (viewer.role === "teacher" || !canAccessGrade(viewer, grade).ok) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const raw = await request.text();
  if (raw.length > MAX_STATE_BYTES) return NextResponse.json({ error: "too large" }, { status: 413 });
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return NextResponse.json({ error: "bad body" }, { status: 400 });

  // Keep only this lab's keys, as strings, and never the local-only ones (face prints).
  const lab = LABS[grade];
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof v === "string" && k.length <= 120 && lab.prefixes.some((p) => k.startsWith(p)) && !lab.localOnly.includes(k)) data[k] = v;
  }

  // Access to this class was checked above (a student may have several classes), so write with the
  // service client, always for this student's own id.
  const supabase = createAdminClient();
  const updatedAt = new Date().toISOString();
  const { error } = await supabase.from("lab_state").upsert({ user_id: viewer.id, grade, data, updated_at: updatedAt });
  if (error) return NextResponse.json({ error: "save failed" }, { status: 500 });

  const items = lab.progress(data).slice(0, 300);
  if (items.length) {
    await supabase.from("progress").upsert(
      items.map((item) => ({ user_id: viewer.id, grade, item })),
      { onConflict: "user_id,grade,item", ignoreDuplicates: true },
    );
  }
  return NextResponse.json({ ok: true, updatedAt, progress: items.length });
}

export const PUT = save;
export const POST = save; // navigator.sendBeacon uses POST
