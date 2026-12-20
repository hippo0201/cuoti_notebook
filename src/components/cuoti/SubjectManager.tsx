"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  FolderPlus,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import type { SubjectDTO } from "@/lib/cuoti/subjects";

interface SubjectManagerProps {
  initialSubjects: SubjectDTO[];
}

export function SubjectManager({ initialSubjects }: SubjectManagerProps) {
  const [subjects, setSubjects] = useState<SubjectDTO[]>(initialSubjects);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingTarget, setDeletingTarget] = useState<SubjectDTO | null>(null);
  const [reordering, setReordering] = useState(false);
  const [error, setError] = useState("");

  async function refreshSubjects() {
    const res = await fetch("/api/subjects", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { subjects: SubjectDTO[] };
      setSubjects(data.subjects);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const trimmed = newName.trim();
    if (!trimmed) {
      setError("请输入学科名称");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        subject?: SubjectDTO;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "添加学科失败");
        return;
      }
      setNewName("");
      if (data.subject) {
        setSubjects((prev) => [...prev, data.subject!]);
      } else {
        await refreshSubjects();
      }
    } finally {
      setCreating(false);
    }
  }

  function startEdit(subject: SubjectDTO) {
    setError("");
    setEditingId(subject.id);
    setEditingName(subject.name);
  }

  async function handleSaveRename(id: string) {
    setError("");
    const trimmed = editingName.trim();
    if (!trimmed) {
      setError("学科名称不能为空");
      return;
    }

    setSavingId(id);
    try {
      const res = await fetch(`/api/subjects/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        subject?: SubjectDTO;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "重命名失败");
        return;
      }
      setEditingId(null);
      if (data.subject) {
        setSubjects((prev) =>
          prev.map((item) => (item.id === id ? data.subject! : item))
        );
      } else {
        await refreshSubjects();
      }
    } finally {
      setSavingId(null);
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= subjects.length) return;

    setError("");
    const next = [...subjects];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    setSubjects(next);

    setReordering(true);
    try {
      const res = await fetch("/api/subjects/reorder", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orderedIds: next.map((item) => item.id) }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "保存排序失败");
        await refreshSubjects();
      }
    } finally {
      setReordering(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingTarget) return;
    setError("");
    setSavingId(deletingTarget.id);
    try {
      const res = await fetch(`/api/subjects/${deletingTarget.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "删除学科失败");
        return;
      }
      setDeletingTarget(null);
      await refreshSubjects();
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            管学科
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            自定义你的学习学科与展示顺序；删除自定义学科时，其下错题会自动归入「未分类」。
          </p>
        </div>
      </div>

      <form
        onSubmit={handleCreate}
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          maxLength={20}
          placeholder="输入新学科名称（如：生物、政治、错题专题）"
          className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
        >
          {creating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FolderPlus className="h-4 w-4" />
          )}
          新增学科
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {subjects.map((subject, index) => {
          const isEditing = editingId === subject.id;
          const isBusy = savingId === subject.id;

          return (
            <div
              key={subject.id}
              className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {isEditing ? (
                  <div className="flex flex-1 items-center gap-2">
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      maxLength={20}
                      className="w-full max-w-xs rounded-lg border border-indigo-400 px-3 py-1.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-indigo-100"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSaveRename(subject.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                    >
                      <Check className="h-3.5 w-3.5" />
                      保存
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      <X className="h-3.5 w-3.5" />
                      取消
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="truncate font-medium text-slate-900">
                      {subject.name}
                    </span>
                    {subject.isDefault && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                        默认保护
                      </span>
                    )}
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                      {subject.mistakeCount} 道错题
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 self-end sm:self-auto">
                <button
                  type="button"
                  title="上移"
                  disabled={index === 0 || reordering}
                  onClick={() => handleMove(index, -1)}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="下移"
                  disabled={index === subjects.length - 1 || reordering}
                  onClick={() => handleMove(index, 1)}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>

                {!subject.isDefault && !isEditing && (
                  <>
                    <button
                      type="button"
                      onClick={() => startEdit(subject)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      重命名
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingTarget(subject)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      删除
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {deletingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">确认删除学科</h2>
            <p className="mt-2 text-sm text-slate-600">
              确定要删除学科「<span className="font-semibold text-slate-900">{deletingTarget.name}</span>」吗？
              {deletingTarget.mistakeCount > 0
                ? `该学科下的 ${deletingTarget.mistakeCount} 道错题将自动迁移至「未分类」，不会丢失。`
                : "该学科下暂无错题。"}
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="button"
                disabled={savingId === deletingTarget.id}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {savingId === deletingTarget.id && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
