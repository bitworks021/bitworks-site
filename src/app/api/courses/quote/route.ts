import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { quoteCourse } from "@/lib/pricing";

export async function GET(request: NextRequest) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "signed out" }, { status: 401 });
  const id = z.string().uuid().safeParse(request.nextUrl.searchParams.get("course"));
  if (!id.success) return NextResponse.json({ error: "bad course" }, { status: 400 });
  const q = await quoteCourse(id.data, request.nextUrl.searchParams.get("coupon"));
  if (!q) return NextResponse.json({ error: "not available" }, { status: 404 });
  return NextResponse.json(q);
}
