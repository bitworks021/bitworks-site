import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "site-media";
const MAX = 4 * 1024 * 1024;

/** The real type of a picture, from its first bytes (the name and the browser's type can be wrong). */
function pictureType(b: Uint8Array): { ext: string; mime: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return { ext: "png", mime: "image/png" };
  if (ascii(0, 4) === "GIF8") return { ext: "gif", mime: "image/gif" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", mime: "image/webp" };
  return null;
}
const isAdmin = async () => (await getViewer())?.role === "admin";
const fail = (status: number, message: string) => NextResponse.json({ message }, { status });

/** The newest pictures, for the picture chooser. */
export async function GET() {
  if (!(await isAdmin())) return fail(403, "Only admins can do this.");
  const bucket = createAdminClient().storage.from(BUCKET);
  const { data, error } = await bucket.list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } });
  if (error) return fail(500, "The picture library is not available. Has the page-builder SQL file been run?");
  return NextResponse.json({ pictures: data.filter((f) => f.id).map((f) => ({ name: f.name, url: bucket.getPublicUrl(f.name).data.publicUrl })) });
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return fail(403, "Only admins can do this.");
  if (Number(request.headers.get("content-length") ?? 0) > MAX + 10_000) return fail(413, "This picture is larger than 4 MB.");
  const file = await request.formData().then((f) => f.get("file"), () => null);
  if (!(file instanceof File) || !file.size) return fail(400, "Choose a picture first.");
  if (file.size > MAX) return fail(413, "This picture is larger than 4 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = pictureType(bytes);
  if (!type) return fail(415, "Use a JPG, PNG, WebP or GIF picture.");
  const stem = file.name.replace(/\.[^.]*$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "picture";
  const name = `${crypto.randomUUID().slice(0, 8)}-${stem}.${type.ext}`;
  const bucket = createAdminClient().storage.from(BUCKET);
  const { error } = await bucket.upload(name, bytes, { contentType: type.mime, cacheControl: "31536000" });
  if (error) return fail(500, "Could not save the picture. Please try again.");
  return NextResponse.json({ name, url: bucket.getPublicUrl(name).data.publicUrl });
}
