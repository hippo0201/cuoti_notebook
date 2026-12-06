import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import {
  MistakeError,
  deleteMistakeForUser,
  getMistakeDetailForUser,
  updateMistakeForUser,
} from "@/lib/mistakes";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "未登录或登录已过期" }, { status: 401 });
  }

  const { id } = await context.params;
  const { searchParams } = request.nextUrl;
  const detail = getMistakeDetailForUser(user.id, id, {
    subjectId: searchParams.get("subjectId") ?? undefined,
    q: searchParams.get("q") ?? undefined,
    sort: searchParams.get("sort") === "oldest" ? "oldest" : "newest",
  });

  if (!detail) {
    return NextResponse.json({ error: "错题不存在或无权查看" }, { status: 404 });
  }
  return NextResponse.json(detail, { status: 200 });
}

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
      | { subjectId?: unknown; ocrText?: unknown; note?: unknown }
      | null;

    const mistake = updateMistakeForUser(user.id, id, {
      subjectId: typeof body?.subjectId === "string" ? body.subjectId : undefined,
      ocrText: typeof body?.ocrText === "string" ? body.ocrText : undefined,
      note: typeof body?.note === "string" ? body.note : undefined,
    });

    return NextResponse.json({ mistake }, { status: 200 });
  } catch (error) {
    if (error instanceof MistakeError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json({ error: "更新错题失败" }, { status: 500 });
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
    await deleteMistakeForUser(user.id, id);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    if (error instanceof MistakeError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json({ error: "删除错题失败" }, { status: 500 });
  }
}
