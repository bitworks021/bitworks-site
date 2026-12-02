import { readFile } from "node:fs/promises";
import { join, resolve, sep, extname } from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { getViewer, canAccessGrade } from "@/lib/auth";
import { isGrade, type Grade } from "@/lib/config";
import { LABS } from "@/lib/labs";
import { buildBridge } from "@/lib/bridge";
import { createAdminClient } from "@/lib/supabase/admin";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".py": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2",
  ".wasm": "application/wasm", ".onnx": "application/octet-stream", ".task": "application/octet-stream",
};

function labHeaders(grade: Grade, type: string, cache: string) {
  const lab = LABS[grade];
  const h = new Headers({
    "Content-Type": type,
    "Cache-Control": cache,
    "Content-Security-Policy": lab.csp,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(self), microphone=(self), fullscreen=(self), geolocation=(), payment=()",
  });
  if (lab.isolated) {
    h.set("Cross-Origin-Opener-Policy", "same-origin");
    h.set("Cross-Origin-Embedder-Policy", "require-corp");
    h.set("Cross-Origin-Resource-Policy", "same-origin");
  }
  return h;
}

export async function GET(request: NextRequest, ctx: RouteContext<"/run/[grade]/[...path]">) {
  const { grade: g, path } = await ctx.params;
  if (!isGrade(g)) return new NextResponse("Not found", { status: 404 });
  const grade = Number(g) as Grade;

  const viewer = await getViewer();
  if (!viewer) return NextResponse.redirect(new URL(`/login?next=/learn/${grade}`, request.url));
  const access = canAccessGrade(viewer, grade);
  if (!access.ok) {
    // HTML navigations go to the class page, which explains what to do; other files get a plain 403.
    if ((request.headers.get("accept") ?? "").includes("text/html")) {
      return NextResponse.redirect(new URL(`/learn/${grade}?locked=${access.reason}`, request.url));
    }
    return new NextResponse("Forbidden", { status: 403 });
  }

  const lab = LABS[grade];
  if (lab.delivery === "download") return NextResponse.redirect(new URL(`/learn/${grade}`, request.url));
  const rel = path.join("/");

  // Per-user bridge script (never cached).
  if (rel === "__bridge.js") {
    const isStudent = viewer.role !== "teacher"; // students and admins save their work; teachers preview
    let snapshot: Record<string, string> | null = null, snapshotAt: string | null = null;
    if (isStudent) {
      // Access to this class was checked above; read only this user's own saved work.
      const supabase = createAdminClient();
      const { data } = await supabase.from("lab_state").select("data, updated_at").eq("user_id", viewer.id).eq("grade", grade).maybeSingle();
      snapshot = (data?.data as Record<string, string>) ?? null;
      snapshotAt = data?.updated_at ?? null;
    }
    const js = buildBridge({ uid: viewer.id, grade, lab, sync: isStudent, label: "My class", snapshot, snapshotAt });
    return new NextResponse(js, { headers: labHeaders(grade, MIME[".js"], "private, no-store") });
  }

  // Resolve the file safely inside lab-content/class-N (no "..", no hidden files).
  const root = resolve(process.cwd(), "lab-content", `class-${grade}`);
  const full = resolve(join(root, rel));
  if (!full.startsWith(root + sep) || path.some((p) => p.startsWith("."))) return new NextResponse("Not found", { status: 404 });

  let body: Buffer;
  try { body = await readFile(full); } catch { return new NextResponse("Not found", { status: 404 }); }
  const ext = extname(full).toLowerCase();
  const type = MIME[ext] ?? "application/octet-stream";

  if (ext === ".html") {
    // Load the bridge before any of the lab's own scripts.
    const html = body.toString("utf8").replace(/<head(\s[^>]*)?>/i, (m) => `${m}\n<script src="__bridge.js"></script>`);
    return new NextResponse(html, { headers: labHeaders(grade, type, "private, no-store") });
  }
  return new NextResponse(new Uint8Array(body), { headers: labHeaders(grade, type, "private, max-age=600") });
}
