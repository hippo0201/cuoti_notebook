import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  deleteUserMistakeImage,
  readUserMistakeImage,
  resolveSafeUserImagePath,
  saveUserMistakeImage,
} from "@/lib/cuoti/storage";

describe("src/lib/storage.ts", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "cuoti-storage-test-"));
    process.env.CUOTI_UPLOAD_DIR = tempDir;
  });

  afterEach(() => {
    delete process.env.CUOTI_UPLOAD_DIR;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("saves, reads, and deletes a user's mistake image", async () => {
    const payload = Buffer.from("fake-jpeg-bytes");
    const relPath = await saveUserMistakeImage("user_1", "mistake_1", payload);
    expect(relPath).toBe("user_1/mistake_1.jpg");

    const readBack = await readUserMistakeImage("user_1", relPath);
    expect(readBack.equals(payload)).toBe(true);

    await deleteUserMistakeImage("user_1", relPath);
    await expect(readUserMistakeImage("user_1", relPath)).rejects.toThrow();

    // Deleting an already removed file should not throw
    await expect(
      deleteUserMistakeImage("user_1", relPath)
    ).resolves.toBeUndefined();
  });

  it("blocks path traversal and cross-user path access", () => {
    expect(() =>
      resolveSafeUserImagePath("user_1", "../../etc/passwd")
    ).toThrow();
    expect(() =>
      resolveSafeUserImagePath("user_1", "user_2/mistake_1.jpg")
    ).toThrow();
    expect(() =>
      resolveSafeUserImagePath("user_1", "/tmp/absolute.jpg")
    ).toThrow();
    expect(() =>
      resolveSafeUserImagePath("../evil", "mistake_1.jpg")
    ).toThrow();
  });
});
