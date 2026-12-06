import crypto from "node:crypto";

export interface DetectedQuestionBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  confidence?: number;
}

export interface OcrSegmentResult {
  mode: "ocr" | "fallback-manual";
  boxes: DetectedQuestionBox[];
  message?: string;
}

export interface OcrProvider {
  segment(imageDataUrl: string): Promise<OcrSegmentResult>;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function normalizeRawBoxes(rawItems: unknown): DetectedQuestionBox[] {
  if (!Array.isArray(rawItems)) return [];
  const normalized: DetectedQuestionBox[] = [];

  for (const item of rawItems) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const rawX = Number(record.x);
    const rawY = Number(record.y);
    const rawW = Number(record.width);
    const rawH = Number(record.height);

    if (
      !Number.isFinite(rawX) ||
      !Number.isFinite(rawY) ||
      !Number.isFinite(rawW) ||
      !Number.isFinite(rawH)
    ) {
      continue;
    }

    const x = clamp01(rawX);
    const y = clamp01(rawY);
    const width = Math.min(1 - x, clamp01(rawW));
    const height = Math.min(1 - y, clamp01(rawH));

    if (width < 0.02 || height < 0.02) {
      continue;
    }

    const text = typeof record.text === "string" ? record.text.trim() : "";
    const confidence =
      typeof record.confidence === "number" && Number.isFinite(record.confidence)
        ? clamp01(record.confidence)
        : undefined;

    normalized.push({
      id: crypto.randomUUID(),
      x,
      y,
      width,
      height,
      text,
      confidence,
    });
  }

  return normalized;
}

export function parseOcrResponseContent(rawContent: string): DetectedQuestionBox[] {
  const cleaned = rawContent
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const parsed = JSON.parse(cleaned) as unknown;
  if (Array.isArray(parsed)) {
    return normalizeRawBoxes(parsed);
  }
  if (parsed && typeof parsed === "object" && "boxes" in parsed) {
    return normalizeRawBoxes((parsed as { boxes: unknown }).boxes);
  }
  return [];
}

export interface OpenAiVisionOcrOptions {
  baseUrl?: string;
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class OpenAiVisionOcrProvider implements OcrProvider {
  private baseUrl: string;
  private apiKey: string;
  private model: string;
  private timeoutMs: number;
  private fetchImpl: typeof fetch;

  constructor(options: OpenAiVisionOcrOptions = {}) {
    this.baseUrl = (options.baseUrl ?? process.env.OCR_API_BASE_URL ?? "").trim();
    this.apiKey = (options.apiKey ?? process.env.OCR_API_KEY ?? "").trim();
    this.model = (options.model ?? process.env.OCR_MODEL ?? "gpt-4o-mini").trim();
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  isConfigured(): boolean {
    return Boolean(this.baseUrl && this.apiKey);
  }

  async segment(imageDataUrl: string): Promise<OcrSegmentResult> {
    if (!this.isConfigured()) {
      return {
        mode: "fallback-manual",
        boxes: [],
        message: "未配置外部 OCR 接口，已自动切换为手动框选模式，请直接在图片上拖拽框选错题。",
      };
    }

    const endpoint = `${this.baseUrl.replace(/\/+$/, "")}/chat/completions`;
    const prompt = [
      "请识别这张试卷/习题图片中的每一道独立题目区域。",
      "请只返回严格 JSON（不要 markdown 说明），格式如下：",
      '{"boxes":[{"x":0.05,"y":0.10,"width":0.90,"height":0.22,"text":"题干文字摘要"}]}',
      "要求：x, y 为题目左上角归一化坐标（0~1），width, height 为归一化宽高（0~1），按题目在页面中的顺序排列。",
    ].join("\n");

    try {
      const response = await this.fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          temperature: 0.1,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: imageDataUrl } },
              ],
            },
          ],
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (!response.ok) {
        return {
          mode: "fallback-manual",
          boxes: [],
          message: `OCR 服务返回状态 ${response.status}，已切换为手动框选模式。`,
        };
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = payload.choices?.[0]?.message?.content;
      if (!content) {
        return {
          mode: "fallback-manual",
          boxes: [],
          message: "OCR 服务未返回有效识别内容，已切换为手动框选模式。",
        };
      }

      const boxes = parseOcrResponseContent(content);
      if (boxes.length === 0) {
        return {
          mode: "fallback-manual",
          boxes: [],
          message: "未自动检测到明确题目边界框，请手动框选错题区域。",
        };
      }

      return {
        mode: "ocr",
        boxes,
      };
    } catch {
      return {
        mode: "fallback-manual",
        boxes: [],
        message: "OCR 服务请求超时或异常，已切换为手动框选模式。",
      };
    }
  }
}

export async function segmentSheetImage(
  imageDataUrl: string,
  provider: OcrProvider = new OpenAiVisionOcrProvider()
): Promise<OcrSegmentResult> {
  return provider.segment(imageDataUrl);
}
