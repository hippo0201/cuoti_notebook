import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/cuoti/auth";
import {
  SubjectError,
  deleteSubjectForUser,
  renameSubjectForUser,
} from "@/lib/cuoti/subjects";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "未登录或登录已过期" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as
      | { name?: unknown }
      | null;
    const name = typeof body?.name === "string" ? body.name : "";
    const subject = renameSubjectForUser(user.id, id, name);
    return NextResponse.json({ subject }, { status: 200 });
  } catch (error) {
    if (error instanceof SubjectError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json({ error: "更新学科失败" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "未登录或登录已过期" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const result = deleteSubjectForUser(user.id, id);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof SubjectError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json({ error: "删除学科失败" }, { status: 500 });
  }
}
