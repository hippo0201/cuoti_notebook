import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { registerUser } from "@/lib/cuoti/auth";
import { getDb, resetDbForTest } from "@/lib/cuoti/db";
import {
  SubjectError,
  createSubjectForUser,
  deleteSubjectForUser,
  listSubjectsForUser,
  renameSubjectForUser,
  reorderSubjectsForUser,
} from "@/lib/cuoti/subjects";

describe("src/lib/subjects.ts", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "cuoti-subjects-test-"));
    process.env.CUOTI_DB_PATH = path.join(tempDir, "test.db");
    resetDbForTest();
  });

  afterEach(() => {
    resetDbForTest();
    delete process.env.CUOTI_DB_PATH;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("initializes defaults, creates, renames, reorders, and enforces duplicate protection", () => {
    const alice = registerUser("alice_s", "pass1234");
    const bob = registerUser("bob_s", "pass1234");

    const bio = createSubjectForUser(alice.id, "生物");
    expect(bio.name).toBe("生物");
    expect(bio.mistakeCount).toBe(0);

    // Duplicate name for same user -> 409
    expect(() => createSubjectForUser(alice.id, " 生物 ")).toThrowError(
      SubjectError
    );
    try {
      createSubjectForUser(alice.id, "生物");
    } catch (err) {
      expect((err as SubjectError).status).toBe(409);
    }

    // Other user can still create same subject name independently
    const bobBio = createSubjectForUser(bob.id, "生物");
    expect(bobBio.name).toBe("生物");

    // Rename custom subject
    const renamed = renameSubjectForUser(alice.id, bio.id, "高中生物");
    expect(renamed.name).toBe("高中生物");

    // Protected default subject cannot be renamed or deleted
    const defaultSubj = listSubjectsForUser(alice.id).find((s) => s.isDefault);
    expect(defaultSubj).toBeDefined();
    expect(() =>
      renameSubjectForUser(alice.id, defaultSubj!.id, "其他")
    ).toThrowError(SubjectError);
    expect(() =>
      deleteSubjectForUser(alice.id, defaultSubj!.id)
    ).toThrowError(SubjectError);

    // Cross-user operation fails with 404
    expect(() =>
      renameSubjectForUser(bob.id, bio.id, "越权修改")
    ).toThrowError(SubjectError);

    // Reorder subjects
    const aliceSubjects = listSubjectsForUser(alice.id);
    const reversedIds = [...aliceSubjects].reverse().map((s) => s.id);
    const reordered = reorderSubjectsForUser(alice.id, reversedIds);
    expect(reordered.map((s) => s.id)).toEqual(reversedIds);
  });

  it("atomically migrates mistakes to 未分类 when deleting a custom subject", () => {
    const alice = registerUser("alice_del", "pass1234");
    const geo = createSubjectForUser(alice.id, "地理");
    const db = getDb();
    const now = Date.now();

    for (let i = 0; i < 3; i++) {
      db.prepare(
        `INSERT INTO mistakes (id, user_id, subject_id, image_path, ocr_text, note, source_type, created_at, updated_at)
         VALUES (?, ?, ?, ?, '', '', 'crop', ?, ?)`
      ).run(`m_${i}`, alice.id, geo.id, `${alice.id}/m_${i}.jpg`, now, now);
    }

    const before = listSubjectsForUser(alice.id);
    expect(before.find((s) => s.id === geo.id)?.mistakeCount).toBe(3);

    const result = deleteSubjectForUser(alice.id, geo.id);
    expect(result.migratedCount).toBe(3);

    const after = listSubjectsForUser(alice.id);
    expect(after.find((s) => s.id === geo.id)).toBeUndefined();
    expect(after.find((s) => s.isDefault)?.mistakeCount).toBe(3);
  });
});
