import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/cuoti/auth";
import {
  SubjectError,
  createSubjectForUser,
  listSubjectsForUser,
} from "@/lib/cuoti/subjects";

export async function GET() {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "未登录或登录已过期" }, { status: 401 });
  }
  const subjects = listSubjectsForUser(user.id);
  return NextResponse.json({ subjects }, { status: 200 });
}

export async function POST(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "未登录或登录已过期" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => null)) as
      | { name?: unknown }
      | null;
    const name = typeof body?.name === "string" ? body.name : "";
    const subject = createSubjectForUser(user.id, name);
    return NextResponse.json({ subject }, { status: 201 });
  } catch (error) {
    if (error instanceof SubjectError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json({ error: "创建学科失败" }, { status: 500 });
  }
}
