import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { getDb, runInTransaction } from "@/lib/db";

export const DEFAULT_SUBJECT_NAMES = [
  "未分类",
  "数学",
  "语文",
  "英语",
  "物理",
  "化学",
] as const;

export interface SubjectDTO {
  id: string;
  name: string;
  isDefault: boolean;
  sortOrder: number;
  mistakeCount: number;
  createdAt: number;
}

export class SubjectError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function initDefaultSubjectsForUser(
  db: DatabaseSync,
  userId: string,
  now = Date.now()
): void {
  const stmt = db.prepare(
    `INSERT INTO subjects (id, user_id, name, is_default, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  DEFAULT_SUBJECT_NAMES.forEach((name, index) => {
    stmt.run(
      crypto.randomUUID(),
      userId,
      name,
      index === 0 ? 1 : 0,
      index,
      now
    );
  });
}

function normalizeSubjectName(rawName: string): string {
  const trimmed = rawName.trim();
  if (!trimmed) {
    throw new SubjectError(400, "学科名称不能为空");
  }
  if (trimmed.length > 20) {
    throw new SubjectError(400, "学科名称不能超过 20 个字符");
  }
  return trimmed;
}

export function listSubjectsForUser(userId: string): SubjectDTO[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
         s.id,
         s.name,
         s.is_default,
         s.sort_order,
         s.created_at,
         COUNT(m.id) AS mistake_count
       FROM subjects s
       LEFT JOIN mistakes m
         ON m.subject_id = s.id AND m.user_id = s.user_id
       WHERE s.user_id = ?
       GROUP BY s.id
       ORDER BY s.sort_order ASC, s.created_at ASC`
    )
    .all(userId) as Array<{
    id: string;
    name: string;
    is_default: number;
    sort_order: number;
    created_at: number;
    mistake_count: number;
  }>;

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    isDefault: row.is_default === 1,
    sortOrder: row.sort_order,
    mistakeCount: Number(row.mistake_count),
    createdAt: row.created_at,
  }));
}

export function getSubjectForUser(
  userId: string,
  subjectId: string
): SubjectDTO | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT
         s.id,
         s.name,
         s.is_default,
         s.sort_order,
         s.created_at,
         COUNT(m.id) AS mistake_count
       FROM subjects s
       LEFT JOIN mistakes m
         ON m.subject_id = s.id AND m.user_id = s.user_id
       WHERE s.id = ? AND s.user_id = ?
       GROUP BY s.id`
    )
    .get(subjectId, userId) as
    | {
        id: string;
        name: string;
        is_default: number;
        sort_order: number;
        created_at: number;
        mistake_count: number;
      }
    | undefined;

  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    isDefault: row.is_default === 1,
    sortOrder: row.sort_order,
    mistakeCount: Number(row.mistake_count),
    createdAt: row.created_at,
  };
}

export function createSubjectForUser(
  userId: string,
  rawName: string
): SubjectDTO {
  const name = normalizeSubjectName(rawName);
  const db = getDb();
  const existing = db
    .prepare(`SELECT id FROM subjects WHERE user_id = ? AND name = ?`)
    .get(userId, name);
  if (existing) {
    throw new SubjectError(409, "学科名称已存在");
  }

  const maxOrderRow = db
    .prepare(
      `SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM subjects WHERE user_id = ?`
    )
    .get(userId) as { max_order: number };
  const sortOrder = Number(maxOrderRow.max_order) + 1;
  const id = crypto.randomUUID();
  const createdAt = Date.now();

  db.prepare(
    `INSERT INTO subjects (id, user_id, name, is_default, sort_order, created_at)
     VALUES (?, ?, ?, 0, ?, ?)`
  ).run(id, userId, name, sortOrder, createdAt);

  return {
    id,
    name,
    isDefault: false,
    sortOrder,
    mistakeCount: 0,
    createdAt,
  };
}

export function renameSubjectForUser(
  userId: string,
  subjectId: string,
  rawName: string
): SubjectDTO {
  const name = normalizeSubjectName(rawName);
  const db = getDb();
  const target = db
    .prepare(
      `SELECT id, name, is_default FROM subjects WHERE id = ? AND user_id = ?`
    )
    .get(subjectId, userId) as
    | { id: string; name: string; is_default: number }
    | undefined;

  if (!target) {
    throw new SubjectError(404, "学科不存在或无权操作");
  }
  if (target.is_default === 1) {
    throw new SubjectError(400, "默认「未分类」学科不可重命名");
  }

  const duplicate = db
    .prepare(
      `SELECT id FROM subjects WHERE user_id = ? AND name = ? AND id != ?`
    )
    .get(userId, name, subjectId);
  if (duplicate) {
    throw new SubjectError(409, "学科名称已存在");
  }

  db.prepare(`UPDATE subjects SET name = ? WHERE id = ? AND user_id = ?`).run(
    name,
    subjectId,
    userId
  );

  const updated = getSubjectForUser(userId, subjectId);
  if (!updated) {
    throw new SubjectError(404, "学科不存在");
  }
  return updated;
}

export function reorderSubjectsForUser(
  userId: string,
  orderedIds: string[]
): SubjectDTO[] {
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    throw new SubjectError(400, "排序列表不能为空");
  }

  const uniqueIds = new Set(orderedIds);
  if (uniqueIds.size !== orderedIds.length) {
    throw new SubjectError(400, "排序列表中存在重复学科");
  }

  runInTransaction((db) => {
    const ownedRows = db
      .prepare(`SELECT id FROM subjects WHERE user_id = ?`)
      .all(userId) as Array<{ id: string }>;
    const ownedSet = new Set(ownedRows.map((r) => r.id));

    for (const id of orderedIds) {
      if (!ownedSet.has(id)) {
        throw new SubjectError(400, "排序列表包含无效或无权访问的学科");
      }
    }

    const updateStmt = db.prepare(
      `UPDATE subjects SET sort_order = ? WHERE id = ? AND user_id = ?`
    );
    orderedIds.forEach((id, index) => {
      updateStmt.run(index, id, userId);
    });
  });

  return listSubjectsForUser(userId);
}

export function deleteSubjectForUser(
  userId: string,
  subjectId: string
): { deletedId: string; migratedCount: number } {
  return runInTransaction((db) => {
    const target = db
      .prepare(
        `SELECT id, is_default FROM subjects WHERE id = ? AND user_id = ?`
      )
      .get(subjectId, userId) as
      | { id: string; is_default: number }
      | undefined;

    if (!target) {
      throw new SubjectError(404, "学科不存在或无权操作");
    }
    if (target.is_default === 1) {
      throw new SubjectError(400, "默认「未分类」学科不可删除");
    }

    const fallbackSubject = db
      .prepare(
        `SELECT id FROM subjects WHERE user_id = ? AND is_default = 1 LIMIT 1`
      )
      .get(userId) as { id: string } | undefined;

    if (!fallbackSubject) {
      throw new SubjectError(500, "缺少默认「未分类」学科，无法迁移错题");
    }

    const now = Date.now();
    const migrateResult = db
      .prepare(
        `UPDATE mistakes
         SET subject_id = ?, updated_at = ?
         WHERE subject_id = ? AND user_id = ?`
      )
      .run(fallbackSubject.id, now, subjectId, userId);

    db.prepare(`DELETE FROM subjects WHERE id = ? AND user_id = ?`).run(
      subjectId,
      userId
    );

    return {
      deletedId: subjectId,
      migratedCount: Number(migrateResult.changes),
    };
  });
}
