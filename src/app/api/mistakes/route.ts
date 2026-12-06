import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { validateImageFileMeta } from "@/lib/crop-utils";
import {
  MistakeError,
  createMistakeBatchForUser,
  listMistakesForUser,
} from "@/lib/mistakes";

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

export async function POST(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "未登录或登录已过期" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const subjectId =
      typeof formData.get("subjectId") === "string"
        ? (formData.get("subjectId") as string).trim()
        : "";
    const ocrText =
      typeof formData.get("ocrText") === "string"
        ? (formData.get("ocrText") as string)
        : "";
    const note =
      typeof formData.get("note") === "string"
        ? (formData.get("note") as string)
        : "";
    const file = formData.get("image");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "请上传错题图片" },
        { status: 400 }
      );
    }
    const check = validateImageFileMeta(
      file.type || "image/jpeg",
      file.size,
      file.name
    );
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const [created] = await createMistakeBatchForUser(user.id, subjectId, [
      { buffer, ocrText, note, sourceType: "manual" },
    ]);

    return NextResponse.json({ mistake: created }, { status: 201 });
  } catch (error) {
    if (error instanceof MistakeError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json({ error: "保存错题失败" }, { status: 500 });
  }
}
