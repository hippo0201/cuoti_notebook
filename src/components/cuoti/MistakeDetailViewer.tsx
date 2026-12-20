"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  Printer,
  Save,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { MistakeDTO } from "@/lib/cuoti/mistakes";
import type { SubjectDTO } from "@/lib/cuoti/subjects";

interface MistakeDetailViewerProps {
  initialMistake: MistakeDTO;
  subjects: SubjectDTO[];
  prevId: string | null;
  nextId: string | null;
  filterQueryString: string;
}

function formatFullDateTime(ts: number): string {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(ts));
}

export function MistakeDetailViewer({
  initialMistake,
  subjects,
  prevId,
  nextId,
  filterQueryString,
}: MistakeDetailViewerProps) {
  const router = useRouter();

  const [mistake, setMistake] = useState<MistakeDTO>(initialMistake);
  const [subjectId, setSubjectId] = useState(initialMistake.subjectId);
  const [ocrText, setOcrText] = useState(initialMistake.ocrText);
  const [note, setNote] = useState(initialMistake.note);

  const [zoomScale, setZoomScale] = useState<1 | 1.5 | 2>(1);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveSuccessOpen, setSaveSuccessOpen] = useState(false);
  const [error, setError] = useState("");

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const qsSuffix = filterQueryString ? `?${filterQueryString}` : "";
  const backHref = `/mistakes${qsSuffix}`;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaveSuccessOpen(false);
    setSaving(true);

    try {
      const res = await fetch(`/api/mistakes/${mistake.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          subjectId,
          ocrText,
          note,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        mistake?: MistakeDTO;
        error?: string;
      };
      if (!res.ok || !data.mistake) {
        setError(data.error || "保存修改失败");
        return;
      }
      setMistake(data.mistake);
      setSaveSuccessOpen(true);
      router.refresh();
    } catch {
      setError("网络异常，保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    setError("");
    setDeleting(true);
    try {
      const res = await fetch(`/api/mistakes/${mistake.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "删除失败");
        setConfirmDelete(false);
        return;
      }
      router.push(backHref);
      router.refresh();
    } catch {
      setError("网络异常，删除失败");
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            返回错题本
          </Link>
          <button
            type="button"
            onClick={() =>
              router.push(
                `/paper?ids=${encodeURIComponent(mistake.id)}&title=${encodeURIComponent(`${mistake.subjectName}错题打印`)}`
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
          >
            <Printer className="h-4 w-4" />
            打印此题
          </button>
        </div>

        <div className="flex items-center gap-2">
          {prevId ? (
            <Link
              href={`/mistakes/${prevId}${qsSuffix}`}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <ChevronLeft className="h-4 w-4" />
              上一题
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-400"
            >
              <ChevronLeft className="h-4 w-4" />
              上一题
            </button>
          )}

          {nextId ? (
            <Link
              href={`/mistakes/${nextId}${qsSuffix}`}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              下一题
              <ChevronRight className="h-4 w-4" />
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-400"
            >
              下一题
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: High-res image viewer */}
        <div className="space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                {mistake.subjectName}
              </span>
              <span className="text-xs text-slate-500">
                录入：{formatFullDateTime(mistake.createdAt)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoomScale(1)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                  zoomScale === 1
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                <ZoomOut className="h-3.5 w-3.5" />
                适应
              </button>
              <button
                type="button"
                onClick={() => setZoomScale(1.5)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                  zoomScale === 1.5
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                <ZoomIn className="h-3.5 w-3.5" />
                150%
              </button>
              <button
                type="button"
                onClick={() => setZoomScale(2)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                  zoomScale === 2
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                200%
              </button>
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                title="全屏看原图"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                全屏
              </button>
            </div>
          </div>

          <div className="overflow-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex min-h-[280px] items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mistake.imageUrl}
                alt={mistake.ocrText || "错题原图"}
                onClick={() => setLightboxOpen(true)}
                style={{
                  width: zoomScale === 1 ? "100%" : `${zoomScale * 100}%`,
                  maxWidth: zoomScale === 1 ? "100%" : "none",
                }}
                className="cursor-zoom-in rounded-lg object-contain transition-all"
              />
            </div>
          </div>
        </div>

        {/* Right: Metadata & Edit Form */}
        <div className="space-y-4 lg:col-span-5">
          <form
            onSubmit={handleSave}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <h2 className="text-base font-bold text-slate-900">
              错题信息与复盘笔记
            </h2>

            <div>
              <label
                htmlFor="detailSubject"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                归属学科
              </label>
              <select
                id="detailSubject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
              >
                {subjects.map((subj) => (
                  <option key={subj.id} value={subj.id}>
                    {subj.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="detailOcrText"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                题干识别文本（可修改以便检索）
              </label>
              <textarea
                id="detailOcrText"
                rows={4}
                value={ocrText}
                onChange={(e) => setOcrText(e.target.value)}
                placeholder="输入或修正题干内容"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="detailNote"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                错因分析 / 解题思路
              </label>
              <textarea
                id="detailNote"
                rows={4}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="记录当时为什么做错、正确思路和易错点"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
              />
            </div>

            <div className="text-xs text-slate-400">
              最近更新：{formatFullDateTime(mistake.updatedAt)}
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm text-rose-700"
              >
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3.5 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
              >
                <Trash2 className="h-4 w-4" />
                删除错题
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                保存修改
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Viewport-Centered Save Success Modal */}
      {saveSuccessOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">保存成功！</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              错题信息与复盘笔记已更新。
            </p>
            <button
              type="button"
              onClick={() => setSaveSuccessOpen(false)}
              className="mt-5 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700"
            >
              确定
            </button>
          </div>
        </div>
      )}

      {/* Fullscreen lightbox */}
      {lightboxOpen && (
        <div
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="h-6 w-6" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mistake.imageUrl}
            alt="高清大图"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] max-w-[95vw] rounded-lg object-contain"
          />
        </div>
      )}

      {/* Confirm delete dialog */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">确认删除错题</h3>
            <p className="mt-2 text-sm text-slate-600">
              删除后将移除该错题记录及其本地保存的裁剪图片，且无法恢复，确认删除吗？
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
