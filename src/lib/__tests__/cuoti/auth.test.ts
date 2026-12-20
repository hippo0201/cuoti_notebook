import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  SESSION_COOKIE_NAME,
  authenticateUser,
  createSession,
  deleteSessionByToken,
  getSessionUserByToken,
  hashPassword,
  registerUser,
  verifyPassword,
} from "@/lib/cuoti/auth";
import { resetDbForTest } from "@/lib/cuoti/db";
import { DEFAULT_SUBJECT_NAMES, listSubjectsForUser } from "@/lib/cuoti/subjects";
import { POST as registerHandler } from "@/app/api/auth/register/route";
import { POST as loginHandler } from "@/app/api/auth/login/route";
import { POST as logoutHandler } from "@/app/api/auth/logout/route";

describe("auth service & routes", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "cuoti-auth-test-"));
    process.env.CUOTI_DB_PATH = path.join(tempDir, "test.db");
    resetDbForTest();
  });

  afterEach(() => {
    resetDbForTest();
    delete process.env.CUOTI_DB_PATH;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("hashes and verifies passwords with per-user salt", () => {
    const { hash, salt } = hashPassword("secret123");
    expect(verifyPassword("secret123", hash, salt)).toBe(true);
    expect(verifyPassword("wrong-pass", hash, salt)).toBe(false);
  });

  it("handles session creation, expiry, and deletion", () => {
    const user = registerUser("student_1", "pass1234");
    const validSession = createSession(user.id, 60_000);
    expect(getSessionUserByToken(validSession.token)?.id).toBe(user.id);

    deleteSessionByToken(validSession.token);
    expect(getSessionUserByToken(validSession.token)).toBeNull();

    const expiredSession = createSession(user.id, -1000);
    expect(getSessionUserByToken(expiredSession.token)).toBeNull();
  });

  it("registers user with default subjects, rejects duplicates (409), checks login (401), and logs out", async () => {
    const regReq = new NextRequest("http://localhost/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "alice_01", password: "password123" }),
      headers: { "content-type": "application/json" },
    });
    const regRes = await registerHandler(regReq);
    expect(regRes.status).toBe(201);
    const regJson = (await regRes.json()) as { user: { id: string; username: string } };
    expect(regJson.user.username).toBe("alice_01");
    expect(regRes.cookies.get(SESSION_COOKIE_NAME)?.value).toBeTruthy();

    const subjects = listSubjectsForUser(regJson.user.id);
    expect(subjects.map((s) => s.name)).toEqual([...DEFAULT_SUBJECT_NAMES]);
    expect(subjects.find((s) => s.name === "未分类")?.isDefault).toBe(true);

    // Duplicate registration -> 409
    const dupReq = new NextRequest("http://localhost/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "alice_01", password: "password123" }),
      headers: { "content-type": "application/json" },
    });
    const dupRes = await registerHandler(dupReq);
    expect(dupRes.status).toBe(409);

    // Wrong password -> 401
    const badLoginReq = new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: "alice_01", password: "wrong" }),
      headers: { "content-type": "application/json" },
    });
    const badLoginRes = await loginHandler(badLoginReq);
    expect(badLoginRes.status).toBe(401);

    // Correct login -> 200
    const goodLoginReq = new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: "alice_01", password: "password123" }),
      headers: { "content-type": "application/json" },
    });
    const goodLoginRes = await loginHandler(goodLoginReq);
    expect(goodLoginRes.status).toBe(200);
    const token = goodLoginRes.cookies.get(SESSION_COOKIE_NAME)?.value;
    expect(token).toBeTruthy();
    expect(getSessionUserByToken(token)?.id).toBe(regJson.user.id);

    // Logout invalidates token
    const logoutReq = new NextRequest("http://localhost/api/auth/logout", {
      method: "POST",
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });
    const logoutRes = await logoutHandler(logoutReq);
    expect(logoutRes.status).toBe(200);
    expect(getSessionUserByToken(token)).toBeNull();
    expect(authenticateUser("alice_01", "password123").id).toBe(regJson.user.id);
  });

  it("allows short Chinese usernames and short passwords, while rejecting empty inputs", async () => {
    const okReq = new NextRequest("http://localhost/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "小明", password: "123" }),
      headers: { "content-type": "application/json" },
    });
    const okRes = await registerHandler(okReq);
    expect(okRes.status).toBe(201);
    expect(authenticateUser("小明", "123").username).toBe("小明");

    const emptyReq = new NextRequest("http://localhost/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "   ", password: "" }),
      headers: { "content-type": "application/json" },
    });
    const emptyRes = await registerHandler(emptyReq);
    expect(emptyRes.status).toBe(400);
  });
});
