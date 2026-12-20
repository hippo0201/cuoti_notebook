import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/cuoti/auth";
import { MistakeError, loadOwnedMistakeImageBuffer } from "@/lib/cuoti/mistakes";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "未登录或登录已过期" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const buffer = await loadOwnedMistakeImageBuffer(user.id, id);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "content-type": "image/jpeg",
        "cache-control": "private, max-age=3600",
      },
    });
  } catch (error) {
    if (error instanceof MistakeError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json({ error: "读取图片失败" }, { status: 500 });
  }
}
