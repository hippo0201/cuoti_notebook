import crypto from "node:crypto";
import { Readable } from "node:stream";
import OcrClient, {
  RecognizeEduPaperCutRequest,
} from "@alicloud/ocr-api20210707";
import { $OpenApiUtil } from "@alicloud/openapi-core";
import * as $dara from "@darabonba/typescript";

const DEFAULT_ALIYUN_OCR_ENDPOINT = "ocr-api.cn-hangzhou.aliyuncs.com";
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export interface AliyunQuestionBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
}

export interface AliyunSegmentResult {
  mode: "aliyun" | "fallback-local";
  boxes: AliyunQuestionBox[];
  message?: string;
}

export interface AliyunOcrClientLike {
  recognizeEduPaperCutWithOptions(
    request: RecognizeEduPaperCutRequest,
    runtime: $dara.RuntimeOptions
  ): Promise<{
    body?: {
      code?: string;
      data?: string;
      message?: string;
    };
  }>;
}

export interface AliyunSegmentOptions {
  subjectName?: string;
  imageType?: "photo" | "scan";
  clientOverride?: AliyunOcrClientLike;
}

function isAliyunOcrConfigured(): boolean {
  const accessKeyId = (process.env.ALIYUN_ACCESS_KEY_ID ?? "").trim();
  const accessKeySecret = (process.env.ALIYUN_ACCESS_KEY_SECRET ?? "").trim();
  return Boolean(accessKeyId && accessKeySecret);
}

export function mapSubjectToAliyunCode(subjectName?: string): string {
  const name = (subjectName ?? "").trim();
  if (!name) return "default";
  if (name.includes("数学")) return "Math";
  if (name.includes("语文")) return "Chinese";
  if (name.includes("英语") || name.toLowerCase().includes("english")) {
    return "English";
  }
  if (name.includes("物理")) return "Physics";
  if (name.includes("化学")) return "Chemistry";
  if (name.includes("生物")) return "Biology";
  if (name.includes("历史")) return "History";
  if (name.includes("地理")) return "Geography";
  if (name.includes("政治") || name.includes("道德与法治")) return "Politics";
  return "default";
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function stripDataUrlPrefix(input: string): string {
  const trimmed = input.trim();
  const commaIdx = trimmed.indexOf(",");
  if (trimmed.startsWith("data:") && commaIdx !== -1) {
    return trimmed.slice(commaIdx + 1).trim();
  }
  return trimmed;
}

interface Point2D {
  x: number;
  y: number;
}

function collectPosPoints(node: unknown, out: Point2D[], depth = 0): void {
  if (depth > 8 || !node || typeof node !== "object") return;

  if (Array.isArray(node)) {
    for (const item of node) {
      collectPosPoints(item, out, depth + 1);
    }
    return;
  }

  const record = node as Record<string, unknown>;
  if (Array.isArray(record.pos)) {
    for (const pt of record.pos) {
      if (pt && typeof pt === "object") {
        const p = pt as Record<string, unknown>;
        const x = Number(p.x);
        const y = Number(p.y);
        if (Number.isFinite(x) && Number.isFinite(y)) {
          out.push({ x, y });
        }
      }
    }
  }

  if (Array.isArray(record.content_list_info)) {
    collectPosPoints(record.content_list_info, out, depth + 1);
  }
  if (Array.isArray(record.element_list)) {
    collectPosPoints(record.element_list, out, depth + 1);
  }
  if (Array.isArray(record.prism_wordsInfo)) {
    collectPosPoints(record.prism_wordsInfo, out, depth + 1);
  }
}

function extractSubjectText(subject: Record<string, unknown>): string {
  const parts: string[] = [];

  if (typeof subject.text === "string" && subject.text.trim()) {
    parts.push(subject.text.trim());
  } else if (typeof subject.content === "string" && subject.content.trim()) {
    parts.push(subject.content.trim());
  }

  if (parts.length === 0 && Array.isArray(subject.content_list_info)) {
    for (const item of subject.content_list_info) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const t =
        typeof rec.text === "string"
          ? rec.text.trim()
          : typeof rec.content === "string"
            ? rec.content.trim()
            : "";
      if (t) parts.push(t);
    }
  }

  if (parts.length === 0 && Array.isArray(subject.prism_wordsInfo)) {
    for (const wordItem of subject.prism_wordsInfo) {
      if (!wordItem || typeof wordItem !== "object") continue;
      const rec = wordItem as Record<string, unknown>;
      if (typeof rec.word === "string" && rec.word.trim()) {
        parts.push(rec.word.trim());
      }
    }
  }

  return parts.join(" ").replace(/\s+/g, " ").trim().slice(0, 500);
}

export function parseAliyunPaperCutData(rawData: unknown): AliyunQuestionBox[] {
  let root: unknown = rawData;
  if (typeof rawData === "string") {
    const trimmed = rawData.trim();
    if (!trimmed) return [];
    try {
      root = JSON.parse(trimmed) as unknown;
    } catch {
      return [];
    }
  }
  if (!root || typeof root !== "object") return [];

  const rootObj = root as Record<string, unknown>;
  const pages = Array.isArray(rootObj.page_list)
    ? rootObj.page_list
    : [rootObj];

  const boxes: AliyunQuestionBox[] = [];

  for (const pageRaw of pages) {
    if (!pageRaw || typeof pageRaw !== "object") continue;
    const page = pageRaw as Record<string, unknown>;

    const pageWidth = Number(
      page.orgWidth || page.width || rootObj.orgWidth || rootObj.width
    );
    const pageHeight = Number(
      page.orgHeight || page.height || rootObj.orgHeight || rootObj.height
    );
    if (
      !Number.isFinite(pageWidth) ||
      !Number.isFinite(pageHeight) ||
      pageWidth <= 0 ||
      pageHeight <= 0
    ) {
      continue;
    }

    const subjects = Array.isArray(page.subject_list)
      ? page.subject_list
      : [];

    for (const subjRaw of subjects) {
      if (!subjRaw || typeof subjRaw !== "object") continue;
      const subj = subjRaw as Record<string, unknown>;

      const points: Point2D[] = [];
      collectPosPoints(subj, points);
      if (points.length === 0) continue;

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const pt of points) {
        if (pt.x < minX) minX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y > maxY) maxY = pt.y;
      }

      const pad = 0.005;
      const x = clamp01(minX / pageWidth - pad);
      const y = clamp01(minY / pageHeight - pad);
      const right = clamp01(maxX / pageWidth + pad);
      const bottom = clamp01(maxY / pageHeight + pad);
      const width = right - x;
      const height = bottom - y;

      if (width < 0.02 || height < 0.02) continue;

      boxes.push({
        id: crypto.randomUUID(),
        x,
        y,
        width,
        height,
        text: extractSubjectText(subj),
      });
    }
  }

  return boxes;
}

function createAliyunOcrClient(): AliyunOcrClientLike {
  const accessKeyId = (process.env.ALIYUN_ACCESS_KEY_ID ?? "").trim();
  const accessKeySecret = (process.env.ALIYUN_ACCESS_KEY_SECRET ?? "").trim();
  const endpoint = (
    process.env.ALIYUN_OCR_ENDPOINT ?? DEFAULT_ALIYUN_OCR_ENDPOINT
  ).trim();

  const config = new $OpenApiUtil.Config({
    accessKeyId,
    accessKeySecret,
    endpoint,
  });

  const ClientCtor =
    (OcrClient as unknown as { default?: typeof OcrClient }).default ??
    OcrClient;
  return new ClientCtor(config);
}

export async function segmentPaperWithAliyun(
  imageDataUrl: string,
  options: AliyunSegmentOptions = {}
): Promise<AliyunSegmentResult> {
  if (!options.clientOverride && !isAliyunOcrConfigured()) {
    return {
      mode: "fallback-local",
      boxes: [],
      message: "尚未配置阿里云 OCR 密钥，已自动使用本地切题",
    };
  }

  const base64Body = stripDataUrlPrefix(imageDataUrl);
  if (!base64Body) {
    return {
      mode: "fallback-local",
      boxes: [],
      message: "图片数据为空，已自动使用本地切题",
    };
  }

  const buffer = Buffer.from(base64Body, "base64");
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
    return {
      mode: "fallback-local",
      boxes: [],
      message: "图片体积超出限制，已自动使用本地切题",
    };
  }

  try {
    const client = options.clientOverride ?? createAliyunOcrClient();
    const request = new RecognizeEduPaperCutRequest({
      cutType: "question",
      imageType: options.imageType ?? "photo",
      outputOricoord: true,
      subject: mapSubjectToAliyunCode(options.subjectName),
      body: Readable.from(buffer),
    });
    const runtime = new $dara.RuntimeOptions({
      readTimeout: 25_000,
      connectTimeout: 10_000,
    });

    const response = await client.recognizeEduPaperCutWithOptions(
      request,
      runtime
    );
    const body = response?.body;
    if (body?.code && body.code !== "200" && body.code !== "OK") {
      console.warn(
        `[aliyun-ocr] RecognizeEduPaperCut error code=${body.code}: ${body.message || ""}`
      );
      return {
        mode: "fallback-local",
        boxes: [],
        message: "阿里云切题服务返回异常，已自动回退为本地切题",
      };
    }

    const boxes = parseAliyunPaperCutData(body?.data);
    if (boxes.length === 0) {
      return {
        mode: "fallback-local",
        boxes: [],
        message: "阿里云未切出明确题目边界，已自动使用本地切题",
      };
    }

    return {
      mode: "aliyun",
      boxes,
    };
  } catch (err) {
    console.warn("[aliyun-ocr] RecognizeEduPaperCut request failed:", err);
    return {
      mode: "fallback-local",
      boxes: [],
      message: "阿里云切题暂时不可用，已自动回退为本地切题",
    };
  }
}
