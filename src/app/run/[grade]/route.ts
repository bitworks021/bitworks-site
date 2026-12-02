import { NextResponse, type NextRequest } from "next/server";
import { isGrade } from "@/lib/config";

export async function GET(request: NextRequest, ctx: RouteContext<"/run/[grade]">) {
  const { grade } = await ctx.params;
  if (!isGrade(grade)) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(new URL(`/run/${grade}/index.html`, request.url));
}
