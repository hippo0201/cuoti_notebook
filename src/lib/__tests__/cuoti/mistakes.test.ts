import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { registerUser } from "@/lib/cuoti/auth";
import { resetDbForTest } from "@/lib/cuoti/db";
import {
  MistakeError,
  createMistakeBatchForUser,
  deleteMistakeForUser,
  getMistakeDetailForUser,
  listMistakesForUser,
  loadOwnedMistakeImageBuffer,
  updateMistakeForUser,
} from "@/lib/cuoti/mistakes";
import { listSubjectsForUser } from "@/lib/cuoti/subjects";

describe("src/lib/mistakes.ts", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "cuoti-mistakes-test-"));
    process.env.CUOTI_DB_PATH = path.join(tempDir, "test.db");
    process.env.CUOTI_UPLOAD_DIR = path.join(tempDir, "uploads");
    resetDbForTest();
  });

  afterEach(() => {
    resetDbForTest();
    delete process.env.CUOTI_DB_PATH;
    delete process.env.CUOTI_UPLOAD_DIR;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("saves batch mistakes, filters, updates, enforces cross-user isolation, and deletes local images", async () => {
    const alice = registerUser("alice_m", "pass1234");
    const bob = registerUser("bob_m", "pass1234");

    const aliceSubjects = listSubjectsForUser(alice.id);
    const math = aliceSubjects.find((s) => s.name === "数学")!;
    const physics = aliceSubjects.find((s) => s.name === "物理")!;

    const created = await createMistakeBatchForUser(alice.id, math.id, [
      {
        buffer: Buffer.from("img-1"),
        ocrText: "求函数导数最大值",
        note: "求导符号粗心",
        sourceType: "crop",
      },
      {
        buffer: Buffer.from("img-2"),
        ocrText: "牛顿第二定律受力分析",
        note: "漏画摩擦力",
        sourceType: "crop",
      },
    ]);
    expect(created).toHaveLength(2);

    // Image isolation
    const imgBuf = await loadOwnedMistakeImageBuffer(alice.id, created[0].id);
    expect(imgBuf.toString()).toBe("img-1");

    await expect(
      loadOwnedMistakeImageBuffer(bob.id, created[0].id)
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      loadOwnedMistakeImageBuffer(alice.id, "non-existent")
    ).rejects.toMatchObject({ status: 404 });

    // Search & filter
    expect(listMistakesForUser(bob.id)).toHaveLength(0);
    const searchHits = listMistakesForUser(alice.id, { q: "摩擦力" });
    expect(searchHits).toHaveLength(1);
    expect(searchHits[0].ocrText).toContain("牛顿");

    // Prev / Next navigation
    const allNewest = listMistakesForUser(alice.id, { sort: "newest" });
    const firstDetail = getMistakeDetailForUser(alice.id, allNewest[0].id, {
      sort: "newest",
    });
    expect(firstDetail?.prevId).toBeNull();
    expect(firstDetail?.nextId).toBe(allNewest[1].id);

    // Update subject & note
    const updated = updateMistakeForUser(alice.id, searchHits[0].id, {
      subjectId: physics.id,
      note: "已复习：注意画受力图",
    });
    expect(updated.subjectId).toBe(physics.id);
    expect(updated.subjectName).toBe("物理");
    expect(updated.note).toBe("已复习：注意画受力图");

    // Cross-user update/delete blocked
    expect(() =>
      updateMistakeForUser(bob.id, created[0].id, { note: "hijack" })
    ).toThrowError(MistakeError);
    await expect(
      deleteMistakeForUser(bob.id, created[0].id)
    ).rejects.toMatchObject({ status: 404 });

    // Delete mistake cleans up local image file
    const expectedFile = path.join(
      process.env.CUOTI_UPLOAD_DIR!,
      alice.id,
      `${created[0].id}.jpg`
    );
    expect(fs.existsSync(expectedFile)).toBe(true);
    await deleteMistakeForUser(alice.id, created[0].id);
    expect(fs.existsSync(expectedFile)).toBe(false);
  });
});
