"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  CheckSquare,
  Eraser,
  Eye,
  ImagePlus,
  Loader2,
  MousePointerClick,
  Plus,
  PlusSquare,
  RefreshCw,
  Save,
  Square,
  Trash2,
  UploadCloud,
} from "lucide-react";
import {
  canvasToPreviewDataUrl,
  clampNormalizedBox,
  cropBoxToJpegBlob,
  cropBoxToThumbDataUrl,
  loadNormalizedImageToCanvas,
  validateImageFileMeta,
} from "@/lib/ocr/crop-utils";
import { detectQuestionBoxesLocally } from "@/lib/ocr/local-segment";
import type { SubjectDTO } from "@/lib/cuoti/subjects";

interface WorkbenchBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  selected: boolean;
  thumbUrl: string;
}

type DragInteraction =
  | {
      type: "move";
      boxId: string;
      startClientX: number;
      startClientY: number;
      moved: boolean;
      originBox: WorkbenchBox;
    }
  | {
      type: "resize";
      boxId: string;
      corner: "nw" | "ne" | "sw" | "se";
      startClientX: number;
      startClientY: number;
      originBox: WorkbenchBox;
    }
  | {
      type: "draw";
      startX: number;
      startY: number;
      currentX: number;
      currentY: number;
    };

interface CropWorkbenchProps {
  subjects: SubjectDTO[];
}

function generateBoxId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `box-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function CropWorkbench({ subjects }: CropWorkbenchProps) {
  const defaultSubject =
    subjects.find((s) => s.isDefault) ?? subjects[0] ?? null;

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cleanedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const segmentationSeqRef = useRef(0);
  const segmentationAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      segmentationAbortRef.current?.abort();
    };
  }, []);

  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [boxes, setBoxes] = useState<WorkbenchBox[]>([]);
  const [activeBoxId, setActiveBoxId] = useState<string | null>(null);
  const [drawMode, setDrawMode] = useState(false);
  const [dragState, setDragState] = useState<DragInteraction | null>(null);

  const [hasCleaned, setHasCleaned] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [removingHandwriting, setRemovingHandwriting] = useState(false);

  const [ocrLoading, setOcrLoading] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{
    tone: "info" | "muted";
    text: string;
  } | null>(null);

  const [selectedSubjectId, setSelectedSubjectId] = useState(
    defaultSubject?.id ?? ""
  );
  const [batchNote, setBatchNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveSuccessCount, setSaveSuccessCount] = useState<number | null>(null);
  const [error, setError] = useState("");

  const selectedBoxes = boxes.filter((b) => b.selected);
  const selectedSubjectName =
    subjects.find((s) => s.id === selectedSubjectId)?.name ?? "错题本";

  function getActiveCanvas(forceOriginal = showOriginal): HTMLCanvasElement | null {
    if (forceOriginal || !cleanedCanvasRef.current) {
      return rawCanvasRef.current;
    }
    return cleanedCanvasRef.current;
  }

  function refreshAllThumbs(canvas: HTMLCanvasElement) {
    setPreviewUrl(canvasToPreviewDataUrl(canvas, 1600, 0.88));
    setBoxes((prev) =>
      prev.map((item) => ({
        ...item,
        thumbUrl: cropBoxToThumbDataUrl(canvas, item),
      }))
    );
  }

  function buildBoxWithThumb(
    raw: { x: number; y: number; width: number; height: number },
    id: string,
    text: string,
    selected: boolean
  ): WorkbenchBox {
    const clamped = clampNormalizedBox(raw);
    const activeCanvas = getActiveCanvas();
    const thumbUrl = activeCanvas
      ? cropBoxToThumbDataUrl(activeCanvas, clamped)
      : "";
    return {
      ...clamped,
      id,
      text,
      selected,
      thumbUrl,
    };
  }

  async function runAutoSegmentation(sourceCanvas?: HTMLCanvasElement | null) {
    const targetCanvas = sourceCanvas ?? getActiveCanvas();
    if (!targetCanvas) return;

    const seq = ++segmentationSeqRef.current;
    segmentationAbortRef.current?.abort();
    const controller = new AbortController();
    segmentationAbortRef.current = controller;

    setOcrLoading(true);
    setStatusNotice(null);
    let fallbackHint = "";

    try {
      try {
        const previewForApi = canvasToPreviewDataUrl(targetCanvas, 1800, 0.88);
        const res = await fetch("/api/ocr/segment", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            imageDataUrl: previewForApi,
            subjectName: selectedSubjectName,
            imageType: "photo",
          }),
          signal: controller.signal,
        });
        if (seq !== segmentationSeqRef.current) return;

        if (res.ok) {
          const data = (await res.json().catch(() => null)) as {
            mode?: "aliyun" | "fallback-local";
            boxes?: Array<{
              id: string;
              x: number;
              y: number;
              width: number;
              height: number;
              text?: string;
            }>;
            message?: string;
          } | null;
          if (seq !== segmentationSeqRef.current) return;

          if (
            data?.mode === "aliyun" &&
            Array.isArray(data.boxes) &&
            data.boxes.length > 0
          ) {
            const mapped = data.boxes.map((item) =>
              buildBoxWithThumb(
                item,
                item.id || generateBoxId(),
                item.text ?? "",
                true
              )
            );
            setBoxes(mapped);
            setActiveBoxId(mapped[0]?.id ?? null);
            setDrawMode(false);
            setStatusNotice({
              tone: "info",
              text: `已通过阿里云试卷切题识别出 ${mapped.length} 道题目 · 点击题框可选/取消错题，拖动边角可微调`,
            });
            return;
          }
          if (data?.message) {
            fallbackHint = data.message;
          }
        }
      } catch {
        if (controller.signal.aborted || seq !== segmentationSeqRef.current) {
          return;
        }
        // Fallback seamlessly to local CV segmentation
      }

      if (seq !== segmentationSeqRef.current) return;

      const localBoxes = detectQuestionBoxesLocally(targetCanvas);
      if (localBoxes.length > 0) {
        const mapped = localBoxes.map((item) =>
          buildBoxWithThumb(item, generateBoxId(), "", true)
        );
        setBoxes(mapped);
        setActiveBoxId(mapped[0]?.id ?? null);
        setDrawMode(false);
        setStatusNotice({
          tone: fallbackHint ? "muted" : "info",
          text: fallbackHint
            ? `${fallbackHint}（本地切出 ${mapped.length} 道题目 · 点击可选/取消，拖动边角可微调）`
            : `已智能切出 ${mapped.length} 道题目 · 点击题框可选/取消错题，拖动边角可微调`,
        });
      } else {
        setBoxes([]);
        setDrawMode(true);
        setStatusNotice({
          tone: "muted",
          text: fallbackHint
            ? `${fallbackHint}，当前未检测到明显分区，已进入「加错题」画框模式，直接在图片上拖拽即可框选。`
            : "未自动检测到明显题目分区，已进入「加错题」画框模式，直接在图片上拖拽即可框选错题。",
        });
      }
    } catch {
      if (seq !== segmentationSeqRef.current) return;
      setBoxes([]);
      setDrawMode(true);
      setStatusNotice({
        tone: "muted",
        text: "自动切题未完成，已切换为「加错题」画框模式，直接在图片上拖拽即可框选错题。",
      });
    } finally {
      if (seq === segmentationSeqRef.current) {
        setOcrLoading(false);
      }
    }
  }

  async function handleRemoveHandwriting() {
    if (!rawCanvasRef.current) return;
    setError("");
    setRemovingHandwriting(true);

    try {
      const rawDataUrl = canvasToPreviewDataUrl(rawCanvasRef.current, 1600, 0.88);
      const res = await fetch("/api/ocr/remove-handwriting", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          imageDataUrl: rawDataUrl,
          enableDetect: false,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        imageDataUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.imageDataUrl) {
        setError(data.error || "去手写处理失败，请检查百度智能云 OCR 配置");
        return;
      }

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("去手写结果加载失败"));
        el.src = data.imageDataUrl!;
      });

      const outCanvas = document.createElement("canvas");
      outCanvas.width = rawCanvasRef.current.width;
      outCanvas.height = rawCanvasRef.current.height;
      const ctx = outCanvas.getContext("2d");
      if (!ctx) {
        setError("画布创建失败");
        return;
      }
      ctx.drawImage(img, 0, 0, outCanvas.width, outCanvas.height);

      cleanedCanvasRef.current = outCanvas;
      setHasCleaned(true);
      setShowOriginal(false);
      refreshAllThumbs(outCanvas);
      setStatusNotice({
        tone: "info",
        text: "已完成百度 AI 去手写处理，可点击「对比原图」查看前后差异，保存时将使用去手写后的图片。",
      });
    } catch {
      setError("调用去手写服务失败，请稍后重试");
    } finally {
      setRemovingHandwriting(false);
    }
  }

  async function handleFileSelected(file: File | undefined | null) {
    if (!file) return;
    setError("");
    setSaveSuccessCount(null);

    const check = validateImageFileMeta(file.type, file.size, file.name);
    if (!check.ok) {
      setError(check.error);
      return;
    }

    segmentationSeqRef.current++;
    segmentationAbortRef.current?.abort();

    try {
      const canvas = await loadNormalizedImageToCanvas(file);
      rawCanvasRef.current = canvas;
      cleanedCanvasRef.current = null;
      setHasCleaned(false);
      setShowOriginal(false);

      const dataUrl = canvasToPreviewDataUrl(canvas, 1600, 0.88);
      setPreviewUrl(dataUrl);
      setBoxes([]);
      setActiveBoxId(null);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "图片读取失败，请确认图片格式完整后重试"
      );
      return;
    }

    await runAutoSegmentation(rawCanvasRef.current);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    void handleFileSelected(file);
  }

  function getRelativePoint(clientX: number, clientY: number) {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return { x: 0, y: 0, width: 1, height: 1 };
    }
    return {
      x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
      width: rect.width,
      height: rect.height,
    };
  }

  function handleStagePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!drawMode || !stageRef.current) return;
    e.preventDefault();
    stageRef.current.setPointerCapture(e.pointerId);
    const pt = getRelativePoint(e.clientX, e.clientY);
    setDragState({
      type: "draw",
      startX: pt.x,
      startY: pt.y,
      currentX: pt.x,
      currentY: pt.y,
    });
  }

  function handleBoxPointerDown(
    e: React.PointerEvent,
    box: WorkbenchBox,
    mode: "move" | "resize",
    corner?: "nw" | "ne" | "sw" | "se"
  ) {
    if (drawMode) return;
    e.stopPropagation();
    e.preventDefault();
    setActiveBoxId(box.id);
    stageRef.current?.setPointerCapture(e.pointerId);

    if (mode === "move") {
      setDragState({
        type: "move",
        boxId: box.id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        moved: false,
        originBox: { ...box },
      });
    } else if (corner) {
      setDragState({
        type: "resize",
        boxId: box.id,
        corner,
        startClientX: e.clientX,
        startClientY: e.clientY,
        originBox: { ...box },
      });
    }
  }

  function handleStagePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragState || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    if (dragState.type === "draw") {
      const pt = getRelativePoint(e.clientX, e.clientY);
      setDragState({
        ...dragState,
        currentX: pt.x,
        currentY: pt.y,
      });
      return;
    }

    const dxPx = e.clientX - dragState.startClientX;
    const dyPx = e.clientY - dragState.startClientY;
    const dx = dxPx / rect.width;
    const dy = dyPx / rect.height;
    const orig = dragState.originBox;

    if (dragState.type === "move") {
      if (!dragState.moved && Math.hypot(dxPx, dyPx) < 5) {
        return;
      }
      if (!dragState.moved) {
        setDragState({ ...dragState, moved: true });
      }
      const nextX = Math.min(1 - orig.width, Math.max(0, orig.x + dx));
      const nextY = Math.min(1 - orig.height, Math.max(0, orig.y + dy));
      setBoxes((prev) =>
        prev.map((item) =>
          item.id === dragState.boxId ? { ...item, x: nextX, y: nextY } : item
        )
      );
      return;
    }

    if (dragState.type === "resize") {
      const minSize = 0.04;
      let left = orig.x;
      let top = orig.y;
      let right = orig.x + orig.width;
      let bottom = orig.y + orig.height;

      if (dragState.corner.includes("w")) {
        left = Math.min(right - minSize, Math.max(0, orig.x + dx));
      }
      if (dragState.corner.includes("e")) {
        right = Math.max(left + minSize, Math.min(1, orig.x + orig.width + dx));
      }
      if (dragState.corner.includes("n")) {
        top = Math.min(bottom - minSize, Math.max(0, orig.y + dy));
      }
      if (dragState.corner.includes("s")) {
        bottom = Math.max(top + minSize, Math.min(1, orig.y + orig.height + dy));
      }

      setBoxes((prev) =>
        prev.map((item) =>
          item.id === dragState.boxId
            ? {
                ...item,
                x: left,
                y: top,
                width: right - left,
                height: bottom - top,
              }
            : item
        )
      );
    }
  }

  function handleStagePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragState) return;
    if (stageRef.current?.hasPointerCapture(e.pointerId)) {
      stageRef.current.releasePointerCapture(e.pointerId);
    }

    if (dragState.type === "draw") {
      const x = Math.min(dragState.startX, dragState.currentX);
      const y = Math.min(dragState.startY, dragState.currentY);
      const width = Math.abs(dragState.currentX - dragState.startX);
      const height = Math.abs(dragState.currentY - dragState.startY);

      if (width >= 0.03 && height >= 0.03) {
        const nextBox = buildBoxWithThumb(
          { x, y, width, height },
          generateBoxId(),
          "",
          true
        );
        setBoxes((prev) => [...prev, nextBox]);
        setActiveBoxId(nextBox.id);
        setDrawMode(false);
      }
    } else if (dragState.type === "move" && !dragState.moved) {
      setBoxes((prev) =>
        prev.map((item) =>
          item.id === dragState.boxId
            ? { ...item, selected: !item.selected }
            : item
        )
      );
    } else if (
      (dragState.type === "move" && dragState.moved) ||
      dragState.type === "resize"
    ) {
      const editedId = dragState.boxId;
      const canvas = getActiveCanvas();
      if (canvas) {
        setBoxes((prev) =>
          prev.map((item) =>
            item.id === editedId
              ? { ...item, thumbUrl: cropBoxToThumbDataUrl(canvas, item) }
              : item
          )
        );
      }
    }

    setDragState(null);
  }

  function addQuickCenterBox() {
    const offset = (boxes.length % 4) * 0.04;
    const nextBox = buildBoxWithThumb(
      {
        x: 0.1 + offset,
        y: 0.15 + offset,
        width: 0.72,
        height: 0.2,
      },
      generateBoxId(),
      "",
      true
    );
    setBoxes((prev) => [...prev, nextBox]);
    setActiveBoxId(nextBox.id);
    setDrawMode(false);
  }

  function toggleBoxSelect(id: string) {
    setBoxes((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item
      )
    );
  }

  function removeBox(id: string) {
    setBoxes((prev) => prev.filter((item) => item.id !== id));
    if (activeBoxId === id) {
      setActiveBoxId(null);
    }
  }

  function selectAllBoxes(selected: boolean) {
    setBoxes((prev) => prev.map((item) => ({ ...item, selected })));
  }

  function updateBoxText(id: string, text: string) {
    setBoxes((prev) =>
      prev.map((item) => (item.id === id ? { ...item, text } : item))
    );
  }

  function resetWorkbench() {
    rawCanvasRef.current = null;
    cleanedCanvasRef.current = null;
    setPreviewUrl("");
    setBoxes([]);
    setActiveBoxId(null);
    setDrawMode(false);
    setHasCleaned(false);
    setShowOriginal(false);
    setStatusNotice(null);
    setSaveSuccessCount(null);
    setError("");
    setBatchNote("");
  }

  async function handleBatchSave() {
    setError("");
    setSaveSuccessCount(null);

    const exportCanvas = getActiveCanvas();

    if (!exportCanvas) {
      setError("请先拍照或上传一张试卷图片");
      return;
    }
    if (selectedBoxes.length === 0) {
      setError("请至少勾选或框选一道错题后再保存");
      return;
    }
    if (!selectedSubjectId) {
      setError("请选择归属学科");
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("subjectId", selectedSubjectId);

      const metadata = selectedBoxes.map((box) => ({
        ocrText: box.text,
        note: batchNote.trim(),
        sourceType: "crop" as const,
      }));
      formData.append("metadata", JSON.stringify(metadata));

      for (let i = 0; i < selectedBoxes.length; i++) {
        const blob = await cropBoxToJpegBlob(
          exportCanvas,
          selectedBoxes[i],
          1800,
          0.9
        );
        formData.append(`file_${i}`, blob, `mistake_${i}.jpg`);
      }

      const res = await fetch("/api/mistakes/batch", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as {
        count?: number;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "保存错题失败，请重试");
        return;
      }

      setSaveSuccessCount(data.count ?? selectedBoxes.length);
    } catch {
      setError("裁剪或上传过程中出错，请重试");
    } finally {
      setSaving(false);
    }
  }

  const drawPreviewRect =
    dragState?.type === "draw"
      ? {
          x: Math.min(dragState.startX, dragState.currentX),
          y: Math.min(dragState.startY, dragState.currentY),
          width: Math.abs(dragState.currentX - dragState.startX),
          height: Math.abs(dragState.currentY - dragState.startY),
        }
      : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
          拍错题与切题工作台
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          拍照或上传整页试卷，自动框选每道题目，点选错题并支持手动画框加题、减题后批量入库。
        </p>
      </div>

      {/* Hidden inputs for mobile camera & local album/file */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void handleFileSelected(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleFileSelected(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {!previewUrl ? (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-xs transition hover:border-indigo-400"
        >
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <UploadCloud className="h-7 w-7" />
          </div>
          <h2 className="text-base font-semibold text-slate-900 sm:text-lg">
            拍照或拖拽试卷图片到这里
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            支持手机拍照或本地 JPG / PNG / WebP 等常见图片，单张不超过 15MB
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700"
            >
              <Camera className="h-4 w-4" />
              拍照录题
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <ImagePlus className="h-4 w-4" />
              选择本地图片
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left: Interactive Crop Canvas */}
          <div className="space-y-3 lg:col-span-8">
            {/* Primary Tools Row */}
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                    <button
                      type="button"
                      onClick={() => setDrawMode(false)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                        !drawMode
                          ? "bg-white text-indigo-700 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <MousePointerClick className="h-3.5 w-3.5" />
                      选错题 / 微调框
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawMode(true)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                        drawMode
                          ? "bg-indigo-600 text-white shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      加错题（画框）
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={addQuickCenterBox}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <PlusSquare className="h-3.5 w-3.5 text-indigo-600" />
                    快速插框
                  </button>
                  <button
                    type="button"
                    disabled={ocrLoading}
                    onClick={() => {
                      const active = getActiveCanvas();
                      if (active) {
                        void runAutoSegmentation(active);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                  >
                    {ocrLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    重新切题
                  </button>

                  <button
                    type="button"
                    disabled={removingHandwriting}
                    onClick={() => void handleRemoveHandwriting()}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
                  >
                    {removingHandwriting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Eraser className="h-3.5 w-3.5" />
                    )}
                    {removingHandwriting ? "去手写处理中..." : "AI 去手写"}
                  </button>

                  {hasCleaned && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = !showOriginal;
                        setShowOriginal(next);
                        const canvas = getActiveCanvas(next);
                        if (canvas) {
                          refreshAllThumbs(canvas);
                        }
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                        showOriginal
                          ? "border-amber-300 bg-amber-50 text-amber-800"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {showOriginal ? "查看去手写" : "对比原图"}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={resetWorkbench}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  换一张图片
                </button>
              </div>
            </div>

            {ocrLoading && (
              <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-700">
                <Loader2 className="h-4 w-4 animate-spin" />
                正在智能识别题目区域...
              </div>
            )}

            {statusNotice && !ocrLoading && (
              <div
                className={`rounded-xl border px-4 py-2.5 text-xs sm:text-sm ${
                  statusNotice.tone === "info"
                    ? "border-sky-200 bg-sky-50 text-sky-800"
                    : "border-slate-200 bg-slate-100 text-slate-700"
                }`}
              >
                {statusNotice.text}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-slate-100 p-4 shadow-xs">
              <div
                ref={stageRef}
                onPointerDown={handleStagePointerDown}
                onPointerMove={handleStagePointerMove}
                onPointerUp={handleStagePointerUp}
                onPointerCancel={handleStagePointerUp}
                className={`relative mx-auto w-full select-none rounded-xl bg-white ${
                  drawMode ? "cursor-crosshair" : "cursor-default"
                }`}
                style={{ touchAction: "none" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="待切题试卷"
                  draggable={false}
                  className="block h-auto w-full select-none rounded-xl"
                />

                {boxes.map((box, idx) => {
                  const isActive = activeBoxId === box.id;
                  const boxStyle = box.selected
                    ? isActive
                      ? "border-emerald-600 bg-emerald-500/12 ring-2 ring-emerald-400/50"
                      : "border-emerald-500 bg-emerald-500/8"
                    : "border-slate-400 border-dashed bg-slate-500/8";

                  return (
                    <div
                      key={box.id}
                      onPointerDown={(e) => handleBoxPointerDown(e, box, "move")}
                      style={{
                        left: `${box.x * 100}%`,
                        top: `${box.y * 100}%`,
                        width: `${box.width * 100}%`,
                        height: `${box.height * 100}%`,
                      }}
                      className={`absolute rounded-md border-2 transition-colors ${boxStyle} ${
                        drawMode ? "pointer-events-none opacity-65" : "cursor-move"
                      }`}
                    >
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => toggleBoxSelect(box.id)}
                        title={box.selected ? "点击取消选择" : "点击选为错题"}
                        className={`absolute -top-3 left-1.5 z-10 flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-white shadow-sm transition ${
                          box.selected
                            ? "bg-emerald-600 hover:bg-emerald-700"
                            : "bg-slate-600/95 hover:bg-slate-700"
                        }`}
                      >
                        {box.selected ? (
                          <CheckSquare className="h-3 w-3" />
                        ) : (
                          <Square className="h-3 w-3" />
                        )}
                        <span>#{idx + 1}</span>
                      </button>

                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => removeBox(box.id)}
                        title="减错题：移除此框"
                        className="absolute -top-3 right-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-md bg-rose-600/95 text-xs font-bold text-white shadow-sm hover:bg-rose-700"
                      >
                        ×
                      </button>

                      {!drawMode && (
                        <>
                          {(["nw", "ne", "sw", "se"] as const).map((corner) => {
                            const posClass =
                              corner === "nw"
                                ? "-left-2 -top-2 cursor-nwse-resize"
                                : corner === "ne"
                                  ? "-right-2 -top-2 cursor-nesw-resize"
                                  : corner === "sw"
                                    ? "-bottom-2 -left-2 cursor-nesw-resize"
                                    : "-bottom-2 -right-2 cursor-nwse-resize";
                            return (
                              <div
                                key={corner}
                                onPointerDown={(e) =>
                                  handleBoxPointerDown(e, box, "resize", corner)
                                }
                                className={`absolute z-10 h-4 w-4 rounded-full border-2 border-white bg-indigo-600 shadow ${posClass}`}
                              />
                            );
                          })}
                        </>
                      )}
                    </div>
                  );
                })}

                {drawPreviewRect && (
                  <div
                    style={{
                      left: `${drawPreviewRect.x * 100}%`,
                      top: `${drawPreviewRect.y * 100}%`,
                      width: `${drawPreviewRect.width * 100}%`,
                      height: `${drawPreviewRect.height * 100}%`,
                    }}
                    className="pointer-events-none absolute rounded-md border-2 border-dashed border-indigo-600 bg-indigo-500/20"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Right: Candidate List (real cropped thumbnails, 选/减错题) & Save Panel */}
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-900">
                  已选错题（{selectedBoxes.length} / {boxes.length}）
                </h2>
                {boxes.length > 0 && (
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => selectAllBoxes(true)}
                      className="font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      全选
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => selectAllBoxes(false)}
                      className="font-medium text-slate-500 hover:text-slate-700"
                    >
                      全不选
                    </button>
                  </div>
                )}
              </div>

              {boxes.length === 0 ? (
                <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                  {drawMode
                    ? "当前处于「加错题（画框）」模式：请直接在左侧图片上按住拖拽，即可框出第一道错题，或点击「快速插框」。"
                    : "暂无候选题目框。请切换到上方「加错题（画框）」模式并在左侧图上拖拽画框，或点击「快速插框」。"}
                </p>
              ) : (
                <div className="mt-3 max-h-[26rem] space-y-2.5 overflow-y-auto pr-1">
                  {boxes.map((box, idx) => (
                    <div
                      key={box.id}
                      onClick={() => setActiveBoxId(box.id)}
                      className={`rounded-xl border p-2.5 transition ${
                        box.selected
                          ? activeBoxId === box.id
                            ? "border-emerald-500 bg-emerald-50/40"
                            : "border-emerald-200 bg-white"
                          : "border-slate-200 bg-slate-50 opacity-75"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                          <input
                            type="checkbox"
                            checked={box.selected}
                            onChange={() => toggleBoxSelect(box.id)}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                          />
                          <span>第 #{idx + 1} 题</span>
                          {box.selected ? (
                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                              已选入库
                            </span>
                          ) : (
                            <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              未选
                            </span>
                          )}
                        </label>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeBox(box.id);
                          }}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          减错题
                        </button>
                      </div>

                      {box.thumbUrl && (
                        <div className="mt-2 overflow-hidden rounded-lg border border-slate-200 bg-white p-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={box.thumbUrl}
                            alt={`第 ${idx + 1} 题裁剪预览`}
                            className="max-h-28 w-full object-contain"
                          />
                        </div>
                      )}

                      <input
                        type="text"
                        value={box.text}
                        onChange={(e) => updateBoxText(box.id, e.target.value)}
                        placeholder="题干关键词或错因摘要（选填，便于检索）"
                        className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-indigo-400"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div>
                <label
                  htmlFor="subjectId"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  归属学科
                </label>
                <select
                  id="subjectId"
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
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
                  htmlFor="batchNote"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  统一备注 / 错因（选填）
                </label>
                <textarea
                  id="batchNote"
                  rows={2}
                  value={batchNote}
                  onChange={(e) => setBatchNote(e.target.value)}
                  placeholder="例如：期中卷错题，注意公式符号"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
                />
              </div>

              <button
                type="button"
                disabled={saving || selectedBoxes.length === 0}
                onClick={handleBatchSave}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                保存选中错题入库（{selectedBoxes.length} 道）
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Viewport-Centered Save Success Modal */}
      {saveSuccessCount !== null && (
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
              已将 <span className="font-semibold text-emerald-700">{saveSuccessCount}</span>{" "}
              道错题保存至「{selectedSubjectName}」
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <Link
                href={`/mistakes?subjectId=${encodeURIComponent(selectedSubjectId)}`}
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700"
              >
                前往错题本查看
              </Link>
              <button
                type="button"
                onClick={resetWorkbench}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                继续拍下一张
              </button>
              <button
                type="button"
                onClick={() => setSaveSuccessCount(null)}
                className="w-full rounded-xl px-4 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
              >
                留在此页继续调整
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
