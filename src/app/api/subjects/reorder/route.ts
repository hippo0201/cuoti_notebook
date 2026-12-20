import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/cuoti/auth";
import { SubjectError, reorderSubjectsForUser } from "@/lib/cuoti/subjects";

export async function PUT(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "未登录或登录已过期" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => null)) as
      | { orderedIds?: unknown }
      | null;
    const orderedIds = Array.isArray(body?.orderedIds)
      ? body.orderedIds.filter((item): item is string => typeof item === "string")
      : [];
    const subjects = reorderSubjectsForUser(user.id, orderedIds);
    return NextResponse.json({ subjects }, { status: 200 });
  } catch (error) {
    if (error instanceof SubjectError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json({ error: "排序保存失败" }, { status: 500 });
  }
}
