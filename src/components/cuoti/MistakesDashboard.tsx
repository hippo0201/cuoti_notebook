"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Camera,
  CheckSquare,
  Loader2,
  Printer,
  RotateCcw,
  Search,
  Square,
} from "lucide-react";
import type { MistakeDTO } from "@/lib/cuoti/mistakes";
import type { SubjectDTO } from "@/lib/cuoti/subjects";

interface MistakesDashboardProps {
  initialMistakes: MistakeDTO[];
  subjects: SubjectDTO[];
  initialSubjectId: string;
  initialQuery: string;
  initialSort: "newest" | "oldest";
}

function formatDateTime(ts: number): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(ts));
}

export function MistakesDashboard({
  initialMistakes,
  subjects,
  initialSubjectId,
  initialQuery,
  initialSort,
}: MistakesDashboardProps) {
  const router = useRouter();

  const [mistakes, setMistakes] = useState<MistakeDTO[]>(initialMistakes);
  const [subjectId, setSubjectId] = useState(initialSubjectId);
  const [query, setQuery] = useState(initialQuery);
  const [sort, setSort] = useState<"newest" | "oldest">(initialSort);
  const [loadingList, setLoadingList] = useState(false);

  // Printer / batch-select state
  const [printSelectMode, setPrintSelectMode] = useState(false);
  const [printSelectedIds, setPrintSelectedIds] = useState<string[]>([]);

  function openAssembledPaper(targetIds: string[]) {
    const qs = new URLSearchParams();
    if (targetIds.length > 0) {
      qs.set("ids", targetIds.join(","));
    }
    qs.set("title", `${activeSubjectName}错题专项卷`);
    router.push(`/paper?${qs.toString()}`);
  }

  function buildFilterSearchParams(
    nextSubjectId: string,
    nextQuery: string,
    nextSort: "newest" | "oldest"
  ) {
    const params = new URLSearchParams();
    if (nextSubjectId && nextSubjectId !== "all") {
      params.set("subjectId", nextSubjectId);
    }
    if (nextQuery.trim()) {
      params.set("q", nextQuery.trim());
    }
    if (nextSort !== "newest") {
      params.set("sort", nextSort);
    }
    return params.toString();
  }

  async function applyFilters(
    nextSubjectId: string,
    nextQuery: string,
    nextSort: "newest" | "oldest"
  ) {
    setSubjectId(nextSubjectId);
    setQuery(nextQuery);
    setSort(nextSort);
    setLoadingList(true);

    const qs = buildFilterSearchParams(nextSubjectId, nextQuery, nextSort);
    router.replace(qs ? `/mistakes?${qs}` : "/mistakes", { scroll: false });

    try {
      const apiParams = new URLSearchParams();
      if (nextSubjectId && nextSubjectId !== "all") {
        apiParams.set("subjectId", nextSubjectId);
      }
      if (nextQuery.trim()) {
        apiParams.set("q", nextQuery.trim());
      }
      apiParams.set("sort", nextSort);

      const res = await fetch(`/api/mistakes?${apiParams.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { mistakes: MistakeDTO[] };
        setMistakes(data.mistakes);
      }
    } finally {
      setLoadingList(false);
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    void applyFilters(subjectId, query, sort);
  }

  function handleResetFilters() {
    setQuery("");
    void applyFilters("all", "", "newest");
  }

  function togglePrintSelect(id: string) {
    setPrintSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function enterPrintSelectMode() {
    setPrintSelectMode(true);
    setPrintSelectedIds(mistakes.map((m) => m.id));
  }

  function exitPrintSelectMode() {
    setPrintSelectMode(false);
    setPrintSelectedIds([]);
  }

  const totalCount = subjects.reduce((acc, s) => acc + s.mistakeCount, 0);
  const currentFilterQs = buildFilterSearchParams(subjectId, query, sort);
  const hasActiveFilter = subjectId !== "all" || query.trim() !== "";
  const activeSubjectName =
    subjectId === "all"
      ? "全部学科"
      : (subjects.find((s) => s.id === subjectId)?.name ?? "错题");

  return (
    <div className="space-y-5">
      {/* Header & primary CTAs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            我的错题本
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            共收录 {totalCount} 道错题，点击卡片进入高清看题与复盘编辑。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mistakes.length > 0 && (
            <button
              type="button"
              onClick={() =>
                printSelectMode ? exitPrintSelectMode() : enterPrintSelectMode()
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
                printSelectMode
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <CheckSquare className="h-4 w-4" />
              {printSelectMode ? "退出选题" : "选题打印"}
            </button>
          )}

          <Link
            href="/capture"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700"
          >
            <Camera className="h-4 w-4" />
            拍错题 / 切题
          </Link>
        </div>
      </div>

      {/* Print selection toolbar */}
      {printSelectMode && mistakes.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/80 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-semibold text-indigo-900">
              已选 {printSelectedIds.length} / {mistakes.length} 道待打印错题
            </span>
            <button
              type="button"
              onClick={() => setPrintSelectedIds(mistakes.map((m) => m.id))}
              className="text-xs font-medium text-indigo-700 hover:underline"
            >
              全选当前
            </button>
            <button
              type="button"
              onClick={() => setPrintSelectedIds([])}
              className="text-xs font-medium text-slate-600 hover:underline"
            >
              全不选
            </button>
          </div>

          <button
            type="button"
            disabled={printSelectedIds.length === 0}
            onClick={() => openAssembledPaper(printSelectedIds)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50 sm:text-sm"
          >
            <Printer className="h-4 w-4" />
            拼卷子（{printSelectedIds.length} 题）
          </button>
        </div>
      )}

      {/* Subject filter pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void applyFilters("all", query, sort)}
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition sm:text-sm ${
            subjectId === "all"
              ? "bg-indigo-600 text-white"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
          }`}
        >
          全部 ({totalCount})
        </button>
        {subjects.map((subj) => (
          <button
            key={subj.id}
            type="button"
            onClick={() => void applyFilters(subj.id, query, sort)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition sm:text-sm ${
              subjectId === subj.id
                ? "bg-indigo-600 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            {subj.name} ({subj.mistakeCount})
          </button>
        ))}
      </div>

      {/* Search & sort bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-xs sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索题目文字或错因备注..."
            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="排序方式"
            value={sort}
            onChange={(e) => {
              const nextSort =
                e.target.value === "oldest" ? "oldest" : "newest";
              void applyFilters(subjectId, query, nextSort);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="newest">最新优先</option>
            <option value="oldest">最早优先</option>
          </select>

          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            搜索
          </button>
        </div>
      </form>

      {/* Mistakes Grid */}
      {loadingList ? (
        <div className="flex items-center justify-center py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          加载错题中...
        </div>
      ) : mistakes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <p className="text-base font-medium text-slate-800">
            {hasActiveFilter ? "当前筛选条件下没有找到错题" : "你的错题本还是空的"}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {hasActiveFilter
              ? "可以试试更换学科、关键词或重置筛选条件。"
              : "去拍一张试卷照片自动切题，收集你的第一道错题吧。"}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {hasActiveFilter ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" />
                重置筛选
              </button>
            ) : (
              <Link
                href="/capture"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <Camera className="h-4 w-4" />
                立即拍错题
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {mistakes.map((item) => {
            const detailHref = currentFilterQs
              ? `/mistakes/${item.id}?${currentFilterQs}`
              : `/mistakes/${item.id}`;
            const selectedForPrint = printSelectedIds.includes(item.id);

            if (printSelectMode) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => togglePrintSelect(item.id)}
                  className={`flex w-full flex-col overflow-hidden rounded-2xl border text-left shadow-xs transition ${
                    selectedForPrint
                      ? "border-indigo-500 bg-indigo-50/30 ring-2 ring-indigo-300/60"
                      : "border-slate-200 bg-white opacity-75 hover:opacity-100"
                  }`}
                >
                  <div className="flex w-full items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3 py-2">
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-indigo-700 shadow-xs">
                      {item.subjectName}
                    </span>
                    <span
                      className={`flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold text-white shadow-xs ${
                        selectedForPrint ? "bg-indigo-600" : "bg-slate-500"
                      }`}
                    >
                      {selectedForPrint ? (
                        <CheckSquare className="h-3.5 w-3.5" />
                      ) : (
                        <Square className="h-3.5 w-3.5" />
                      )}
                      {selectedForPrint ? "已选" : "未选"}
                    </span>
                  </div>

                  <div className="w-full overflow-hidden bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.imageUrl}
                      alt={item.ocrText || item.note || "错题图片"}
                      className="block h-auto max-h-[520px] w-full object-contain p-2"
                    />
                  </div>

                  <div className="flex w-full flex-col justify-between gap-1.5 border-t border-slate-100 p-3">
                    <p className="line-clamp-2 text-sm font-medium text-slate-900">
                      {item.note || item.ocrText || "暂无文字备注"}
                    </p>
                    <div className="text-xs text-slate-400">
                      {formatDateTime(item.createdAt)}
                    </div>
                  </div>
                </button>
              );
            }

            return (
              <Link
                key={item.id}
                href={detailHref}
                className="group flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
              >
                <div className="flex w-full items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3 py-2">
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-indigo-700 shadow-xs">
                    {item.subjectName}
                  </span>
                  <span className="text-xs text-slate-400">
                    {formatDateTime(item.createdAt)}
                  </span>
                </div>

                <div className="w-full overflow-hidden bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.imageUrl}
                    alt={item.ocrText || item.note || "错题图片"}
                    className="block h-auto max-h-[520px] w-full object-contain p-2 transition duration-200 group-hover:scale-[1.01]"
                  />
                </div>

                <div className="flex w-full flex-col justify-between gap-1.5 border-t border-slate-100 p-3">
                  <div className="space-y-1">
                    <p className="line-clamp-2 text-sm font-medium text-slate-900">
                      {item.note || item.ocrText || "暂无文字备注（点击查看原图）"}
                    </p>
                    {item.note && item.ocrText && (
                      <p className="line-clamp-1 text-xs text-slate-500">
                        题干：{item.ocrText}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-end text-xs">
                    <span className="font-medium text-indigo-600 group-hover:underline">
                      看错题 →
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
