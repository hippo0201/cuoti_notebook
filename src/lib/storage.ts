import fs from "node:fs/promises";
import path from "node:path";

const SAFE_SEGMENT_RE = /^[a-zA-Z0-9_-]+$/;

export function getUploadRootDir(): string {
  const configured = process.env.CUOTI_UPLOAD_DIR?.trim();
  if (configured) {
    return path.resolve(configured);
  }
  return path.join(process.cwd(), "data", "uploads");
}

function assertSafeSegment(value: string, label: string): void {
  if (!value || !SAFE_SEGMENT_RE.test(value)) {
    throw new Error(`Invalid ${label}`);
  }
}

export function getUserUploadDir(userId: string): string {
  assertSafeSegment(userId, "userId");
  const root = getUploadRootDir();
  const resolved = path.resolve(root, userId);
  if (!resolved.startsWith(root + path.sep)) {
    throw new Error("Path traversal detected for user upload directory");
  }
  return resolved;
}

export function resolveSafeUserImagePath(
  userId: string,
  storedPath: string
): string {
  const userDir = getUserUploadDir(userId);
  if (!storedPath || storedPath.includes("\0") || path.isAbsolute(storedPath)) {
    throw new Error("Invalid image path");
  }
  const root = getUploadRootDir();
  const resolved = path.resolve(root, storedPath);
  if (!resolved.startsWith(userDir + path.sep)) {
    throw new Error("Path traversal or cross-user image access blocked");
  }
  return resolved;
}

export async function saveUserMistakeImage(
  userId: string,
  mistakeId: string,
  buffer: Buffer
): Promise<string> {
  assertSafeSegment(mistakeId, "mistakeId");
  const userDir = getUserUploadDir(userId);
  await fs.mkdir(userDir, { recursive: true });
  const relativePath = `${userId}/${mistakeId}.jpg`;
  const targetPath = resolveSafeUserImagePath(userId, relativePath);
  await fs.writeFile(targetPath, buffer);
  return relativePath;
}

export async function readUserMistakeImage(
  userId: string,
  storedPath: string
): Promise<Buffer> {
  const targetPath = resolveSafeUserImagePath(userId, storedPath);
  return fs.readFile(targetPath);
}

export async function deleteUserMistakeImage(
  userId: string,
  storedPath: string
): Promise<void> {
  const targetPath = resolveSafeUserImagePath(userId, storedPath);
  try {
    await fs.unlink(targetPath);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code !== "ENOENT") {
      throw error;
    }
  }
}
