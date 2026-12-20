import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/cuoti/auth";
import { listMistakesForUser } from "@/lib/cuoti/mistakes";

export async function GET(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "未登录或登录已过期" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const subjectId = searchParams.get("subjectId") ?? undefined;
  const q = searchParams.get("q") ?? undefined;
  const sort = searchParams.get("sort") === "oldest" ? "oldest" : "newest";

  const mistakes = listMistakesForUser(user.id, { subjectId, q, sort });
  return NextResponse.json({ mistakes }, { status: 200 });
}
