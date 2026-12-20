import crypto from "node:crypto";
import { getDb, runInTransaction } from "@/lib/cuoti/db";
import {
  deleteUserMistakeImage,
  readUserMistakeImage,
  saveUserMistakeImage,
} from "@/lib/cuoti/storage";

export interface MistakeDTO {
  id: string;
  userId: string;
  subjectId: string;
  subjectName: string;
  imageUrl: string;
  ocrText: string;
  note: string;
  sourceType: "crop" | "manual";
  createdAt: number;
  updatedAt: number;
}

export interface MistakeListFilters {
  subjectId?: string;
  q?: string;
  sort?: "newest" | "oldest";
}

export class MistakeError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface RawMistakeRow {
  id: string;
  user_id: string;
  subject_id: string;
  subject_name: string;
  image_path: string;
  ocr_text: string;
  note: string;
  source_type: string;
  created_at: number;
  updated_at: number;
}

function toMistakeDTO(row: RawMistakeRow): MistakeDTO {
  return {
    id: row.id,
    userId: row.user_id,
    subjectId: row.subject_id,
    subjectName: row.subject_name,
    imageUrl: `/api/images/${row.id}`,
    ocrText: row.ocr_text,
    note: row.note,
    sourceType: row.source_type === "manual" ? "manual" : "crop",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildFilterWhere(
  userId: string,
  filters: MistakeListFilters = {}
): { whereSql: string; params: Array<string> } {
  const clauses = ["m.user_id = ?"];
  const params: Array<string> = [userId];

  const subjectId = filters.subjectId?.trim();
  if (subjectId && subjectId !== "all") {
    clauses.push("m.subject_id = ?");
    params.push(subjectId);
  }

  const q = filters.q?.trim();
  if (q) {
    clauses.push("(m.ocr_text LIKE ? OR m.note LIKE ?)");
    const pattern = `%${q}%`;
    params.push(pattern, pattern);
  }

  return {
    whereSql: clauses.join(" AND "),
    params,
  };
}

export function listMistakesForUser(
  userId: string,
  filters: MistakeListFilters = {}
): MistakeDTO[] {
  const db = getDb();
  const { whereSql, params } = buildFilterWhere(userId, filters);
  const orderSql =
    filters.sort === "oldest"
      ? "m.created_at ASC, m.id ASC"
      : "m.created_at DESC, m.id DESC";

  const rows = db
    .prepare(
      `SELECT
         m.id,
         m.user_id,
         m.subject_id,
         s.name AS subject_name,
         m.image_path,
         m.ocr_text,
         m.note,
         m.source_type,
         m.created_at,
         m.updated_at
       FROM mistakes m
       JOIN subjects s
         ON s.id = m.subject_id AND s.user_id = m.user_id
       WHERE ${whereSql}
       ORDER BY ${orderSql}`
    )
    .all(...params) as unknown as RawMistakeRow[];

  return rows.map(toMistakeDTO);
}

export function getMistakeDetailForUser(
  userId: string,
  mistakeId: string,
  filters: MistakeListFilters = {}
): {
  mistake: MistakeDTO;
  prevId: string | null;
  nextId: string | null;
} | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT
         m.id,
         m.user_id,
         m.subject_id,
         s.name AS subject_name,
         m.image_path,
         m.ocr_text,
         m.note,
         m.source_type,
         m.created_at,
         m.updated_at
       FROM mistakes m
       JOIN subjects s
         ON s.id = m.subject_id AND s.user_id = m.user_id
       WHERE m.id = ? AND m.user_id = ?`
    )
    .get(mistakeId, userId) as RawMistakeRow | undefined;

  if (!row) return null;

  const list = listMistakesForUser(userId, filters);
  const idx = list.findIndex((item) => item.id === mistakeId);
  const prevId = idx > 0 ? list[idx - 1].id : null;
  const nextId = idx >= 0 && idx < list.length - 1 ? list[idx + 1].id : null;

  return {
    mistake: toMistakeDTO(row),
    prevId,
    nextId,
  };
}

function assertSubjectOwnedByUser(userId: string, subjectId: string): void {
  const db = getDb();
  const owned = db
    .prepare(`SELECT id FROM subjects WHERE id = ? AND user_id = ?`)
    .get(subjectId, userId);
  if (!owned) {
    throw new MistakeError(400, "所选学科不存在或无权操作");
  }
}

export interface CreateMistakeItemInput {
  buffer: Buffer;
  ocrText?: string;
  note?: string;
  sourceType?: "crop" | "manual";
}

export async function createMistakeBatchForUser(
  userId: string,
  subjectId: string,
  items: CreateMistakeItemInput[]
): Promise<MistakeDTO[]> {
  if (!subjectId) {
    throw new MistakeError(400, "请选择归属学科");
  }
  assertSubjectOwnedByUser(userId, subjectId);

  if (!items.length) {
    throw new MistakeError(400, "请至少选择或上传一道错题");
  }

  const prepared: Array<{
    id: string;
    imagePath: string;
    ocrText: string;
    note: string;
    sourceType: "crop" | "manual";
    createdAt: number;
  }> = [];

  const baseTime = Date.now();
  try {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const id = crypto.randomUUID();
      const imagePath = await saveUserMistakeImage(userId, id, item.buffer);
      prepared.push({
        id,
        imagePath,
        ocrText: (item.ocrText ?? "").trim(),
        note: (item.note ?? "").trim(),
        sourceType: item.sourceType === "manual" ? "manual" : "crop",
        createdAt: baseTime + i,
      });
    }

    runInTransaction((db) => {
      const stmt = db.prepare(
        `INSERT INTO mistakes (
           id, user_id, subject_id, image_path, ocr_text, note, source_type, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const entry of prepared) {
        stmt.run(
          entry.id,
          userId,
          subjectId,
          entry.imagePath,
          entry.ocrText,
          entry.note,
          entry.sourceType,
          entry.createdAt,
          entry.createdAt
        );
      }
    });
  } catch (error) {
    await Promise.all(
      prepared.map((entry) =>
        deleteUserMistakeImage(userId, entry.imagePath).catch(() => undefined)
      )
    );
    throw error;
  }

  const createdMap = new Map(
    listMistakesForUser(userId)
      .filter((m) => prepared.some((p) => p.id === m.id))
      .map((m) => [m.id, m])
  );
  return prepared
    .map((p) => createdMap.get(p.id))
    .filter((m): m is MistakeDTO => Boolean(m));
}

export function updateMistakeForUser(
  userId: string,
  mistakeId: string,
  patch: {
    subjectId?: string;
    ocrText?: string;
    note?: string;
  }
): MistakeDTO {
  const db = getDb();
  const existing = db
    .prepare(
      `SELECT id, subject_id, ocr_text, note
       FROM mistakes
       WHERE id = ? AND user_id = ?`
    )
    .get(mistakeId, userId) as
    | { id: string; subject_id: string; ocr_text: string; note: string }
    | undefined;

  if (!existing) {
    throw new MistakeError(404, "错题不存在或无权操作");
  }

  const nextSubjectId =
    patch.subjectId !== undefined ? patch.subjectId.trim() : existing.subject_id;
  if (patch.subjectId !== undefined) {
    assertSubjectOwnedByUser(userId, nextSubjectId);
  }

  const nextOcrText =
    patch.ocrText !== undefined ? patch.ocrText : existing.ocr_text;
  const nextNote = patch.note !== undefined ? patch.note : existing.note;
  const updatedAt = Date.now();

  db.prepare(
    `UPDATE mistakes
     SET subject_id = ?, ocr_text = ?, note = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(nextSubjectId, nextOcrText, nextNote, updatedAt, mistakeId, userId);

  const detail = getMistakeDetailForUser(userId, mistakeId);
  if (!detail) {
    throw new MistakeError(404, "错题不存在");
  }
  return detail.mistake;
}

export async function deleteMistakeForUser(
  userId: string,
  mistakeId: string
): Promise<void> {
  const db = getDb();
  const row = db
    .prepare(`SELECT image_path FROM mistakes WHERE id = ? AND user_id = ?`)
    .get(mistakeId, userId) as { image_path: string } | undefined;

  if (!row) {
    throw new MistakeError(404, "错题不存在或无权操作");
  }

  db.prepare(`DELETE FROM mistakes WHERE id = ? AND user_id = ?`).run(
    mistakeId,
    userId
  );

  await deleteUserMistakeImage(userId, row.image_path);
}

export async function loadOwnedMistakeImageBuffer(
  userId: string,
  mistakeId: string
): Promise<Buffer> {
  const db = getDb();
  const row = db
    .prepare(`SELECT user_id, image_path FROM mistakes WHERE id = ?`)
    .get(mistakeId) as { user_id: string; image_path: string } | undefined;

  if (!row) {
    throw new MistakeError(404, "图片不存在");
  }
  if (row.user_id !== userId) {
    throw new MistakeError(403, "无权访问该图片");
  }

  try {
    return await readUserMistakeImage(userId, row.image_path);
  } catch {
    throw new MistakeError(404, "图片文件不存在");
  }
}
