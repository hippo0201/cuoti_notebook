export const ALLOWED_IMAGE_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".bmp",
  ".avif",
  ".heic",
] as const;

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export interface NormalizedBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PixelRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export function validateImageFileMeta(
  mimeType: string,
  sizeBytes: number,
  fileName?: string
): { ok: true } | { ok: false; error: string } {
  const normalizedMime = mimeType.trim().toLowerCase();
  const normalizedName = (fileName ?? "").trim().toLowerCase();
  const hasImageMime = normalizedMime.startsWith("image/");
  const hasImageExt = ALLOWED_IMAGE_EXTENSIONS.some((ext) =>
    normalizedName.endsWith(ext)
  );

  if (!hasImageMime && !(normalizedMime === "" && hasImageExt)) {
    return {
      ok: false,
      error: "请选择图片文件（支持 JPG、PNG、WebP 等常见图片格式）",
    };
  }
  if (sizeBytes <= 0) {
    return {
      ok: false,
      error: "图片文件不能为空",
    };
  }
  if (sizeBytes > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      error: "图片大小不能超过 15MB",
    };
  }
  return { ok: true };
}

export function clampNormalizedBox(
  box: NormalizedBox,
  minSize = 0.03
): NormalizedBox {
  const safeMin = Math.min(0.5, Math.max(0.01, minSize));
  const x = Math.min(1 - safeMin, Math.max(0, box.x));
  const y = Math.min(1 - safeMin, Math.max(0, box.y));
  const width = Math.min(1 - x, Math.max(safeMin, box.width));
  const height = Math.min(1 - y, Math.max(safeMin, box.height));
  return { x, y, width, height };
}

export function normalizedBoxToPixelRect(
  box: NormalizedBox,
  imageWidth: number,
  imageHeight: number
): PixelRect {
  const safeW = Math.max(1, Math.round(imageWidth));
  const safeH = Math.max(1, Math.round(imageHeight));
  const clamped = clampNormalizedBox(box, 0.01);

  const sx = Math.min(safeW - 1, Math.max(0, Math.round(clamped.x * safeW)));
  const sy = Math.min(safeH - 1, Math.max(0, Math.round(clamped.y * safeH)));
  const sw = Math.min(
    safeW - sx,
    Math.max(1, Math.round(clamped.width * safeW))
  );
  const sh = Math.min(
    safeH - sy,
    Math.max(1, Math.round(clamped.height * safeH))
  );

  return { sx, sy, sw, sh };
}

export async function loadNormalizedImageToCanvas(
  file: File
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("无法创建图片画布上下文");
  }

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      return canvas;
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("图片加载失败"));
      element.src = objectUrl;
    });
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    ctx.drawImage(img, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function canvasToPreviewDataUrl(
  sourceCanvas: HTMLCanvasElement,
  maxEdge = 1600,
  quality = 0.85
): string {
  const scale = Math.min(
    1,
    maxEdge / Math.max(sourceCanvas.width, sourceCanvas.height)
  );
  if (scale >= 1) {
    return sourceCanvas.toDataURL("image/jpeg", quality);
  }

  const tempCanvas = document.createElement("canvas");
  tempCanvas.width = Math.max(1, Math.round(sourceCanvas.width * scale));
  tempCanvas.height = Math.max(1, Math.round(sourceCanvas.height * scale));
  const ctx = tempCanvas.getContext("2d");
  if (!ctx) {
    return sourceCanvas.toDataURL("image/jpeg", quality);
  }
  ctx.drawImage(sourceCanvas, 0, 0, tempCanvas.width, tempCanvas.height);
  return tempCanvas.toDataURL("image/jpeg", quality);
}

export function cropBoxToThumbDataUrl(
  sourceCanvas: HTMLCanvasElement,
  box: NormalizedBox,
  maxEdge = 480,
  quality = 0.8
): string {
  const { sx, sy, sw, sh } = normalizedBoxToPixelRect(
    box,
    sourceCanvas.width,
    sourceCanvas.height
  );

  const scale = Math.min(1, maxEdge / Math.max(sw, sh));
  const targetW = Math.max(1, Math.round(sw * scale));
  const targetH = Math.max(1, Math.round(sh * scale));

  const outCanvas = document.createElement("canvas");
  outCanvas.width = targetW;
  outCanvas.height = targetH;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, targetW, targetH);
  return outCanvas.toDataURL("image/jpeg", quality);
}

export async function cropBoxToJpegBlob(
  sourceCanvas: HTMLCanvasElement,
  box: NormalizedBox,
  maxEdge = 1800,
  quality = 0.9
): Promise<Blob> {
  const { sx, sy, sw, sh } = normalizedBoxToPixelRect(
    box,
    sourceCanvas.width,
    sourceCanvas.height
  );

  const scale = Math.min(1, maxEdge / Math.max(sw, sh));
  const targetW = Math.max(1, Math.round(sw * scale));
  const targetH = Math.max(1, Math.round(sh * scale));

  const outCanvas = document.createElement("canvas");
  outCanvas.width = targetW;
  outCanvas.height = targetH;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) {
    throw new Error("无法创建裁剪画布上下文");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, targetW, targetH);

  return new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("裁剪图片导出失败"));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality
    );
  });
}
