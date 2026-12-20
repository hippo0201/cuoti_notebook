import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/cuoti/auth";
import { segmentPaperWithAliyun } from "@/lib/ocr/aliyun-ocr";
import { MAX_IMAGE_BYTES } from "@/lib/ocr/crop-utils";

export async function POST(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "未登录或登录已过期" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => null)) as {
      imageDataUrl?: unknown;
      subjectName?: unknown;
      imageType?: unknown;
    } | null;

    const imageDataUrl =
      typeof body?.imageDataUrl === "string" ? body.imageDataUrl : "";
    if (!imageDataUrl.startsWith("data:image/")) {
      return NextResponse.json({ error: "无效的图片数据" }, { status: 400 });
    }
    if (imageDataUrl.length > MAX_IMAGE_BYTES * 1.4) {
      return NextResponse.json(
        { error: "图片体积过大，请压缩后再试" },
        { status: 400 }
      );
    }

    const subjectName =
      typeof body?.subjectName === "string" ? body.subjectName : undefined;
    const imageType = body?.imageType === "scan" ? "scan" : "photo";

    const result = await segmentPaperWithAliyun(imageDataUrl, {
      subjectName,
      imageType,
    });
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      {
        mode: "fallback-local",
        boxes: [],
        message: "切题服务暂时不可用，已切换为本地切题",
      },
      { status: 200 }
    );
  }
}
