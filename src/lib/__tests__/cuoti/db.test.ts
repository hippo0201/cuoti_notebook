import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDbForTest } from "@/lib/cuoti/db";

describe("src/lib/db.ts", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "cuoti-db-test-"));
    process.env.CUOTI_DB_PATH = path.join(tempDir, "test.db");
    resetDbForTest();
  });

  afterEach(() => {
    resetDbForTest();
    delete process.env.CUOTI_DB_PATH;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("initializes required tables, indexes, WAL mode, and foreign keys", () => {
    const db = getDb();

    const tables = db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
      )
      .all() as Array<{ name: string }>;
    const tableNames = tables.map((row) => row.name);
    expect(tableNames).toEqual(
      expect.arrayContaining(["users", "sessions", "subjects", "mistakes"])
    );

    const indexes = db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_%'"
      )
      .all() as Array<{ name: string }>;
    const indexNames = indexes.map((row) => row.name);
    expect(indexNames).toEqual(
      expect.arrayContaining([
        "idx_sessions_user_id",
        "idx_subjects_user_sort",
        "idx_mistakes_user_subject_created",
      ])
    );

    const fkRow = db.prepare("PRAGMA foreign_keys").get() as {
      foreign_keys: number;
    };
    expect(fkRow.foreign_keys).toBe(1);

    const walRow = db.prepare("PRAGMA journal_mode").get() as {
      journal_mode: string;
    };
    expect(walRow.journal_mode.toLowerCase()).toBe("wal");
  });

  it("enforces foreign key constraints on subjects and mistakes", () => {
    const db = getDb();
    expect(() => {
      db.prepare(
        "INSERT INTO subjects (id, user_id, name, is_default, sort_order, created_at) VALUES (?, ?, ?, 0, 0, ?)"
      ).run("s1", "missing-user", "数学", Date.now());
    }).toThrow();
  });
});
