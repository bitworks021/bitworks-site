import { NextResponse, type NextRequest } from "next/server";
import { getViewer } from "@/lib/auth";
import { isGrade, type Grade } from "@/lib/config";
import { quote } from "@/lib/pricing";

export async function GET(request: NextRequest) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "signed out" }, { status: 401 });
  const g = request.nextUrl.searchParams.get("grade");
  if (!isGrade(g)) return NextResponse.json({ error: "bad class" }, { status: 400 });
  const q = await quote(Number(g) as Grade, request.nextUrl.searchParams.get("coupon"));
  if (!q) return NextResponse.json({ error: "not available" }, { status: 404 });
  return NextResponse.json(q);
}
