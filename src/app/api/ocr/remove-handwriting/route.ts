import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/cuoti/auth";
import { BaiduOcrError, removeHandwritingWithBaidu } from "@/lib/ocr/baidu-ocr";

export async function POST(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "未登录或登录已过期" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => null)) as {
      imageDataUrl?: unknown;
      enableDetect?: unknown;
    } | null;

    const imageDataUrl =
      typeof body?.imageDataUrl === "string" ? body.imageDataUrl : "";
    const enableDetect = body?.enableDetect === true;

    const result = await removeHandwritingWithBaidu(imageDataUrl, {
      enableDetect,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof BaiduOcrError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "百度去手写请求失败，请稍后重试" },
      { status: 500 }
    );
  }
}
