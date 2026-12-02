import { createReadStream, existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { getViewer, canAccessGrade } from "@/lib/auth";
import { isGrade, type Grade } from "@/lib/config";
import { LABS } from "@/lib/labs";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "lab-downloads";

/**
 * Gated download of a lab that runs on the student's own computer (Class 5).
 * Only signed-in users who may access the class get a short-lived link.
 * The file lives in a PRIVATE Supabase Storage bucket (or ./lab-downloads when self-hosting).
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/download/[grade]">) {
  const { grade: g } = await ctx.params;
  if (!isGrade(g)) return new NextResponse("Not found", { status: 404 });
  const grade = Number(g) as Grade;
  if (LABS[grade].delivery !== "download") return NextResponse.redirect(new URL(`/run/${grade}/index.html`, request.url));

  const viewer = await getViewer();
  if (!viewer) return NextResponse.redirect(new URL(`/login?next=/learn/${grade}`, request.url));
  const access = canAccessGrade(viewer, grade);
  if (!access.ok) return NextResponse.redirect(new URL(`/learn/${grade}?locked=${access.reason}`, request.url));

  const file = `class-${grade}.zip`;
  const admin = createAdminClient();
  await admin.from("audit_log").insert({ actor: viewer.id, action: "lab.download", target: file });

  // 1) Supabase Storage: a signed URL valid for 2 minutes.
  const { data } = await admin.storage.from(BUCKET).createSignedUrl(file, 120, { download: `BITworks-Class${grade}-Lab.zip` });
  if (data?.signedUrl) return NextResponse.redirect(data.signedUrl);

  // 2) Self-hosted fallback: stream from disk.
  const local = resolve(process.cwd(), "lab-downloads", file);
  if (existsSync(local)) {
    const stream = Readable.toWeb(createReadStream(local)) as ReadableStream;
    return new NextResponse(stream, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Length": String(statSync(local).size),
        "Content-Disposition": `attachment; filename="BITworks-Class${grade}-Lab.zip"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  return new NextResponse("The download is not available yet. Please contact support.", { status: 503 });
}
