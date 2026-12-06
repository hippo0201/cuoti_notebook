import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextResponse } from "next/server";
import { getDb, runInTransaction } from "@/lib/db";
import { initDefaultSubjectsForUser } from "@/lib/subjects";

export const SESSION_COOKIE_NAME = "cuoti_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthUser {
  id: string;
  username: string;
  createdAt: number;
}

export class AuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function hashPassword(password: string, existingSalt?: string): {
  hash: string;
  salt: string;
} {
  const salt = existingSalt ?? crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return { hash: derived, salt };
}

export function verifyPassword(
  password: string,
  expectedHash: string,
  salt: string
): boolean {
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (actual.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(actual, expected);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function validateCredentials(
  rawUsername: string,
  password: string
): string {
  const username = rawUsername.trim();
  if (username.length < 1 || username.length > 32) {
    throw new AuthError(400, "用户名长度需为 1 至 32 个字符");
  }
  if (typeof password !== "string" || password.length < 1 || password.length > 128) {
    throw new AuthError(400, "密码不能为空且不能超过 128 位");
  }
  return username;
}

export function registerUser(
  rawUsername: string,
  password: string
): AuthUser {
  const username = validateCredentials(rawUsername, password);
  const { hash, salt } = hashPassword(password);
  const userId = crypto.randomUUID();
  const createdAt = Date.now();

  try {
    runInTransaction((db) => {
      const existing = db
        .prepare(`SELECT id FROM users WHERE username = ?`)
        .get(username);
      if (existing) {
        throw new AuthError(409, "该用户名已被注册");
      }

      db.prepare(
        `INSERT INTO users (id, username, password_hash, password_salt, created_at)
         VALUES (?, ?, ?, ?, ?)`
      ).run(userId, username, hash, salt, createdAt);

      initDefaultSubjectsForUser(db, userId, createdAt);
    });
  } catch (error) {
    if (error instanceof AuthError) {
      throw error;
    }
    const msg = error instanceof Error ? error.message : "";
    if (msg.includes("UNIQUE constraint failed")) {
      throw new AuthError(409, "该用户名已被注册");
    }
    throw error;
  }

  return { id: userId, username, createdAt };
}

export function authenticateUser(
  rawUsername: string,
  password: string
): AuthUser {
  const username = rawUsername.trim();
  if (!username || !password) {
    throw new AuthError(401, "用户名或密码错误");
  }

  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, username, password_hash, password_salt, created_at
       FROM users
       WHERE username = ?`
    )
    .get(username) as
    | {
        id: string;
        username: string;
        password_hash: string;
        password_salt: string;
        created_at: number;
      }
    | undefined;

  if (!row || !verifyPassword(password, row.password_hash, row.password_salt)) {
    throw new AuthError(401, "用户名或密码错误");
  }

  return {
    id: row.id,
    username: row.username,
    createdAt: row.created_at,
  };
}

export function createSession(
  userId: string,
  ttlMs = SESSION_TTL_MS
): { token: string; expiresAt: number } {
  const db = getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(token);
  const now = Date.now();
  const expiresAt = now + ttlMs;

  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), userId, tokenHash, expiresAt, now);

  return { token, expiresAt };
}

export function getSessionUserByToken(token: string | undefined | null): AuthUser | null {
  if (!token) return null;
  const db = getDb();
  const tokenHash = hashSessionToken(token);
  const now = Date.now();

  const row = db
    .prepare(
      `SELECT u.id, u.username, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        id: string;
        username: string;
        created_at: number;
        expires_at: number;
      }
    | undefined;

  if (!row) return null;
  if (row.expires_at <= now) {
    db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
    return null;
  }

  return {
    id: row.id,
    username: row.username,
    createdAt: row.created_at,
  };
}

export function deleteSessionByToken(token: string | undefined | null): void {
  if (!token) return;
  const db = getDb();
  db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(
    hashSessionToken(token)
  );
}

export function isHttpsRequest(headers: Headers, protocol?: string): boolean {
  const forwardedProto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedProto) {
    return forwardedProto === "https";
  }
  return protocol === "https:";
}

export function setSessionCookie(
  response: NextResponse,
  token: string,
  expiresAt: number,
  secure = false
): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
    secure,
  });
}

export function clearSessionCookie(
  response: NextResponse,
  secure = false
): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure,
  });
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getSessionUserByToken(token);
}

export async function requireApiUser(): Promise<AuthUser | null> {
  return getCurrentUser();
}

export async function requirePageUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}
