import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { MAX_IMAGE_BYTES, validateImageFileMeta } from "@/lib/crop-utils";
import { segmentSheetImage } from "@/lib/ocr";

export async function POST(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "未登录或登录已过期" }, { status: 401 });
  }

  try {
    const contentType = request.headers.get("content-type") ?? "";
    let dataUrl = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("image");
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "请上传有效的试卷图片文件" },
          { status: 400 }
        );
      }
      const check = validateImageFileMeta(file.type, file.size, file.name);
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      dataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;
    } else {
      const body = (await request.json().catch(() => null)) as
        | { imageDataUrl?: unknown }
        | null;
      const raw = typeof body?.imageDataUrl === "string" ? body.imageDataUrl : "";
      if (!raw.startsWith("data:image/")) {
        return NextResponse.json({ error: "无效的图片数据" }, { status: 400 });
      }
      if (raw.length > MAX_IMAGE_BYTES * 1.4) {
        return NextResponse.json(
          { error: "图片体积过大，请压缩后再试" },
          { status: 400 }
        );
      }
      dataUrl = raw;
    }

    const result = await segmentSheetImage(dataUrl);
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      {
        mode: "fallback-manual",
        boxes: [],
        message: "切题服务暂时不可用，已切换为手动框选模式。",
      },
      { status: 200 }
    );
  }
}
