import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  deleteSessionByToken,
  isHttpsRequest,
} from "@/lib/cuoti/auth";

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  deleteSessionByToken(token);

  const response = NextResponse.json({ ok: true }, { status: 200 });
  const secure = isHttpsRequest(request.headers, request.nextUrl.protocol);
  clearSessionCookie(response, secure);
  return response;
}
