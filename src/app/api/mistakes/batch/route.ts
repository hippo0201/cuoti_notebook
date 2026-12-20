import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/cuoti/auth";
import { validateImageFileMeta } from "@/lib/ocr/crop-utils";
import { MistakeError, createMistakeBatchForUser } from "@/lib/cuoti/mistakes";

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
    const metadataRaw = formData.get("metadata");
    const metadataList =
      typeof metadataRaw === "string"
        ? (JSON.parse(metadataRaw) as Array<{
            ocrText?: string;
            note?: string;
            sourceType?: "crop" | "manual";
          }>)
        : [];

    const items: Array<{
      buffer: Buffer;
      ocrText: string;
      note: string;
      sourceType: "crop" | "manual";
    }> = [];

    for (let i = 0; i < metadataList.length; i++) {
      const file = formData.get(`file_${i}`);
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: `缺少第 ${i + 1} 道错题的裁剪图片` },
          { status: 400 }
        );
      }
      const check = validateImageFileMeta(file.type || "image/jpeg", file.size);
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const meta = metadataList[i] ?? {};
      items.push({
        buffer,
        ocrText: typeof meta.ocrText === "string" ? meta.ocrText : "",
        note: typeof meta.note === "string" ? meta.note : "",
        sourceType: meta.sourceType === "manual" ? "manual" : "crop",
      });
    }

    const mistakes = await createMistakeBatchForUser(user.id, subjectId, items);
    return NextResponse.json(
      { mistakes, count: mistakes.length },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof MistakeError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json({ error: "批量保存错题失败" }, { status: 500 });
  }
}
