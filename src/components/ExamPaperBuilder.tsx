"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowUp, FileText, Printer, Trash2 } from "lucide-react";
import type { MistakeDTO } from "@/lib/mistakes";

type PaperSize = "a4" | "b5" | "80mm" | "58mm";

interface ExamPaperBuilderProps {
  initialMistakes: MistakeDTO[];
  initialTitle: string;
}

const PAPER_SIZE_OPTIONS: Array<{ value: PaperSize; label: string; widthClass: string }> = [
  { value: "a4", label: "A4 试卷", widthClass: "max-w-[210mm]" },
  { value: "b5", label: "B5 错题本", widthClass: "max-w-[176mm]" },
  { value: "80mm", label: "热敏机 80mm", widthClass: "max-w-[80mm]" },
  { value: "58mm", label: "热敏机 58mm", widthClass: "max-w-[58mm]" },
];

const QUESTION_GAP_PRESETS: Array<{ label: string; value: number }> = [
  { label: "紧凑", value: 8 },
  { label: "适中", value: 20 },
  { label: "宽松", value: 48 },
];

export default function ExamPaperBuilder({
  initialMistakes,
  initialTitle,
}: ExamPaperBuilderProps) {
  const [items, setItems] = useState<MistakeDTO[]>(initialMistakes);
  const [title, setTitle] = useState(initialTitle || "错题专项练习卷");
  const [paperSize, setPaperSize] = useState<PaperSize>("a4");
  const [columns, setColumns] = useState<1 | 2>(1);
  const [questionGap, setQuestionGap] = useState<number>(20);
  const [showStudentHeader, setShowStudentHeader] = useState(true);
  const [showSubjectTag, setShowSubjectTag] = useState(true);
  const [showNote, setShowNote] = useState(false);

  const isThermal = paperSize === "80mm" || paperSize === "58mm";
  const effectiveColumns = isThermal ? 1 : columns;
  const activePaperMeta =
    PAPER_SIZE_OPTIONS.find((opt) => opt.value === paperSize) ?? PAPER_SIZE_OPTIONS[0];

  function moveItem(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <div className="space-y-5">
      {/* Screen-only toolbar */}
      <div className="print:hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <Link
              href="/mistakes"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              返回错题本
            </Link>
            <div>
              <h1 className="text-base font-semibold text-slate-900">错题组卷预览</h1>
              <p className="text-xs text-slate-500">
                已汇集 {items.length} 道错题，可调整版式、排序或直接打印导出 PDF
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={items.length === 0}
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            打印 / 导出 PDF
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
          <label className="flex items-center gap-2 text-slate-700">
            <span className="text-xs font-medium text-slate-500">纸张</span>
            <select
              value={paperSize}
              onChange={(e) => setPaperSize(e.target.value as PaperSize)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 outline-none focus:border-indigo-400"
            >
              {PAPER_SIZE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-slate-500">排版</span>
            <button
              type="button"
              disabled={isThermal}
              onClick={() => setColumns(1)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                effectiveColumns === 1
                  ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
                  : "bg-slate-50 text-slate-600 hover:bg-slate-100"
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              单栏
            </button>
            <button
              type="button"
              disabled={isThermal}
              onClick={() => setColumns(2)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                effectiveColumns === 2
                  ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
                  : "bg-slate-50 text-slate-600 hover:bg-slate-100"
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              双栏
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">题目间距</span>
            <div className="flex items-center gap-1">
              {QUESTION_GAP_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setQuestionGap(preset.value)}
                  className={`rounded-lg px-2 py-1 text-xs font-medium transition ${
                    questionGap === preset.value
                      ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
                      : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <input
              type="range"
              min={0}
              max={120}
              step={4}
              value={questionGap}
              onChange={(e) => setQuestionGap(Number(e.target.value))}
              aria-label="题目间距"
              className="h-1.5 w-24 cursor-pointer accent-indigo-600"
            />
            <span className="w-10 text-right font-mono text-xs text-slate-600">
              {questionGap}px
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={showStudentHeader}
                onChange={(e) => setShowStudentHeader(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              显示姓名得分栏
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={showSubjectTag}
                onChange={(e) => setShowSubjectTag(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              显示学科标签
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={showNote}
                onChange={(e) => setShowNote(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              附带错因备注
            </label>
          </div>
        </div>
      </div>

      {/* Assembled Exam Paper Sheet */}
      {items.length === 0 ? (
        <div className="mx-auto max-w-xl rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-base font-semibold text-slate-800">当前试卷还没有题目</h2>
          <p className="mt-1 text-sm text-slate-500">
            请先返回错题本，勾选需要练习的错题后再点击“拼卷子”。
          </p>
          <Link
            href="/mistakes"
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" />
            返回错题本选题
          </Link>
        </div>
      ) : (
        <div className="flex justify-center pb-8 print:block print:pb-0">
          <article
            className={`cuoti-paper-sheet w-full ${activePaperMeta.widthClass} rounded-xl border border-slate-200 bg-white shadow-md ${
              isThermal ? "p-3" : "p-6 sm:p-10"
            }`}
          >
            {/* Paper Header */}
            <header className="border-b-2 border-slate-800 pb-4 text-center">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-label="试卷标题"
                className={`w-full bg-transparent text-center font-bold text-slate-900 outline-none focus:rounded-md focus:bg-slate-50 print:bg-transparent ${
                  isThermal ? "text-base" : "text-xl sm:text-2xl"
                }`}
              />
              <p className="mt-1 text-xs text-slate-500">
                共 {items.length} 道错题 · {activePaperMeta.label}
              </p>

              {showStudentHeader && !isThermal && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-slate-200 pt-3 text-xs text-slate-700 sm:text-sm">
                  <span>姓名：______________</span>
                  <span>班级：__________</span>
                  <span>得分：________</span>
                  <span>日期：____________</span>
                </div>
              )}
              {showStudentHeader && isThermal && (
                <div className="mt-2 border-t border-dashed border-slate-300 pt-2 text-left text-[11px] text-slate-700">
                  姓名：__________  日期：__________
                </div>
              )}
            </header>

            {/* Questions Grid */}
            <div
              className={`mt-5 grid gap-x-5 ${
                effectiveColumns === 2 ? "grid-cols-1 md:grid-cols-2 print:grid-cols-2" : "grid-cols-1"
              }`}
              style={{ rowGap: `${questionGap}px` }}
            >
              {items.map((item, idx) => (
                <section
                  key={item.id}
                  className="cuoti-print-card rounded-lg border border-slate-200 p-3.5 print:border-slate-300"
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-slate-900 px-1.5 text-xs font-bold text-white print:border print:border-slate-900 print:bg-transparent print:text-slate-900">
                        {idx + 1}
                      </span>
                      {showSubjectTag && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 print:border print:border-slate-300 print:bg-transparent">
                          {item.subjectName}
                        </span>
                      )}
                    </div>

                    <div className="print:hidden flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        title="上移"
                        className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        title="下移"
                        className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        title="移出本卷"
                        className="rounded-md p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {item.imageUrl ? (
                    <div className="overflow-hidden rounded-md bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.imageUrl}
                        alt={`第 ${idx + 1} 题`}
                        className={`mx-auto w-full object-contain ${
                          isThermal ? "max-h-60" : "max-h-[420px]"
                        }`}
                      />
                    </div>
                  ) : item.ocrText ? (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                      {item.ocrText}
                    </p>
                  ) : null}

                  {showNote && item.note.trim() && (
                    <div className="mt-2.5 rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-xs text-amber-900 print:border-slate-300 print:bg-transparent print:text-slate-700">
                      <span className="font-semibold">错因备注：</span>
                      {item.note}
                    </div>
                  )}
                </section>
              ))}
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
