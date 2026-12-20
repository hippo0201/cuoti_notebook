import { NextRequest, NextResponse } from "next/server";
import {
  AuthError,
  authenticateUser,
  createSession,
  isHttpsRequest,
  setSessionCookie,
} from "@/lib/cuoti/auth";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as
      | { username?: unknown; password?: unknown }
      | null;
    const username = typeof body?.username === "string" ? body.username : "";
    const password = typeof body?.password === "string" ? body.password : "";

    const user = authenticateUser(username, password);
    const { token, expiresAt } = createSession(user.id);

    const response = NextResponse.json({ user }, { status: 200 });
    const secure = isHttpsRequest(request.headers, request.nextUrl.protocol);
    setSessionCookie(response, token, expiresAt, secure);
    return response;
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json({ error: "登录失败，请稍后重试" }, { status: 500 });
  }
}
