const ALLOWED_IMAGE_EXTENSIONS = [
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

interface PixelRect {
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

function isHeicLikeFile(file: File): boolean {
  const mime = file.type.trim().toLowerCase();
  const name = file.name.trim().toLowerCase();
  return (
    mime.includes("heic") ||
    mime.includes("heif") ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

function drawScaledToCanvas(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  maxEdge: number
): HTMLCanvasElement {
  if (srcWidth <= 0 || srcHeight <= 0) {
    throw new Error("图片尺寸无效，请确认图片完整后重试");
  }

  const scale = Math.min(1, maxEdge / Math.max(srcWidth, srcHeight));
  const targetW = Math.max(1, Math.round(srcWidth * scale));
  const targetH = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("无法创建图片画布上下文");
  }
  ctx.drawImage(source, 0, 0, targetW, targetH);
  return canvas;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("图片加载失败"));
    element.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("读取图片数据失败"));
      }
    };
    reader.onerror = () => reject(new Error("读取图片数据失败"));
    reader.readAsDataURL(file);
  });
}

export async function loadNormalizedImageToCanvas(
  file: File,
  maxEdge = 2400
): Promise<HTMLCanvasElement> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      try {
        return drawScaledToCanvas(bitmap, bitmap.width, bitmap.height, maxEdge);
      } finally {
        bitmap.close();
      }
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    return drawScaledToCanvas(
      img,
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      maxEdge
    );
  } catch {
    // Fallback to FileReader DataURL in case mobile WebView/browser restricts blob URLs
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  try {
    const dataUrl = await readFileAsDataUrl(file);
    const img = await loadImageElement(dataUrl);
    return drawScaledToCanvas(
      img,
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      maxEdge
    );
  } catch {
    if (isHeicLikeFile(file)) {
      throw new Error(
        "当前浏览器不支持直接解码 HEIC/HEIF 格式，请先转为 JPG/PNG 或将手机相机格式设为“兼容性最佳”后重试"
      );
    }
    throw new Error("图片读取失败，请确认图片格式完整后重试");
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

export function whitenPaperBackground(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): void {
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) {
    return;
  }

  const cols = Math.min(32, Math.max(4, Math.round(width / 36)));
  const rows = Math.min(32, Math.max(4, Math.round(height / 36)));
  const gridCount = cols * rows;
  const gridR = new Float32Array(gridCount);
  const gridG = new Float32Array(gridCount);
  const gridB = new Float32Array(gridCount);

  // Reusable 256-bin luminance histogram avoids per-pixel object allocation & sorting
  const histCount = new Uint32Array(256);
  const histR = new Uint32Array(256);
  const histG = new Uint32Array(256);
  const histB = new Uint32Array(256);

  for (let cy = 0; cy < rows; cy++) {
    const y0 = Math.floor((cy * height) / rows);
    const y1 = Math.max(y0 + 1, Math.floor(((cy + 1) * height) / rows));
    for (let cx = 0; cx < cols; cx++) {
      const x0 = Math.floor((cx * width) / cols);
      const x1 = Math.max(x0 + 1, Math.floor(((cx + 1) * width) / cols));
      const step = Math.max(1, Math.floor(Math.min(x1 - x0, y1 - y0) / 16));

      histCount.fill(0);
      histR.fill(0);
      histG.fill(0);
      histB.fill(0);
      let totalSamples = 0;

      for (let y = y0; y < y1; y += step) {
        const rowOffset = y * width;
        for (let x = x0; x < x1; x += step) {
          const i = (rowOffset + x) * 4;
          const r = rgba[i];
          const g = rgba[i + 1];
          const b = rgba[i + 2];
          const bin = Math.min(
            255,
            Math.max(0, Math.round(0.299 * r + 0.587 * g + 0.114 * b))
          );
          histCount[bin]++;
          histR[bin] += r;
          histG[bin] += g;
          histB[bin] += b;
          totalSamples++;
        }
      }

      const targetTop = Math.max(1, Math.ceil(totalSamples * 0.25));
      let picked = 0;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;

      for (let bin = 255; bin >= 0 && picked < targetTop; bin--) {
        const cnt = histCount[bin];
        if (cnt === 0) continue;
        const need = targetTop - picked;
        if (cnt <= need) {
          sumR += histR[bin];
          sumG += histG[bin];
          sumB += histB[bin];
          picked += cnt;
        } else {
          const ratio = need / cnt;
          sumR += histR[bin] * ratio;
          sumG += histG[bin] * ratio;
          sumB += histB[bin] * ratio;
          picked += need;
        }
      }

      const count = Math.max(1, picked);
      const cellIdx = cy * cols + cx;
      gridR[cellIdx] = Math.min(255, Math.max(110, sumR / count));
      gridG[cellIdx] = Math.min(255, Math.max(110, sumG / count));
      gridB[cellIdx] = Math.min(255, Math.max(110, sumB / count));
    }
  }

  // Smooth the coarse illumination grid once with a 3x3 average to avoid block seams
  const smoothR = new Float32Array(gridCount);
  const smoothG = new Float32Array(gridCount);
  const smoothB = new Float32Array(gridCount);

  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      let accR = 0;
      let accG = 0;
      let accB = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = cy + dy;
        if (ny < 0 || ny >= rows) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx;
          if (nx < 0 || nx >= cols) continue;
          const idx = ny * cols + nx;
          accR += gridR[idx];
          accG += gridG[idx];
          accB += gridB[idx];
          n++;
        }
      }
      const outIdx = cy * cols + cx;
      smoothR[outIdx] = accR / n;
      smoothG[outIdx] = accG / n;
      smoothB[outIdx] = accB / n;
    }
  }

  for (let y = 0; y < height; y++) {
    const gy = Math.min(rows - 1, Math.max(0, ((y + 0.5) / height) * rows - 0.5));
    const y0 = Math.floor(gy);
    const y1 = Math.min(rows - 1, y0 + 1);
    const ty = gy - y0;

    for (let x = 0; x < width; x++) {
      const gx = Math.min(cols - 1, Math.max(0, ((x + 0.5) / width) * cols - 0.5));
      const x0 = Math.floor(gx);
      const x1 = Math.min(cols - 1, x0 + 1);
      const tx = gx - x0;

      const i00 = y0 * cols + x0;
      const i10 = y0 * cols + x1;
      const i01 = y1 * cols + x0;
      const i11 = y1 * cols + x1;

      const w00 = (1 - tx) * (1 - ty);
      const w10 = tx * (1 - ty);
      const w01 = (1 - tx) * ty;
      const w11 = tx * ty;

      const bgR = smoothR[i00] * w00 + smoothR[i10] * w10 + smoothR[i01] * w01 + smoothR[i11] * w11;
      const bgG = smoothG[i00] * w00 + smoothG[i10] * w10 + smoothG[i01] * w01 + smoothG[i11] * w11;
      const bgB = smoothB[i00] * w00 + smoothB[i10] * w10 + smoothB[i01] * w01 + smoothB[i11] * w11;

      const offset = (y * width + x) * 4;
      const nr = Math.min(255, (rgba[offset] / bgR) * 255);
      const ng = Math.min(255, (rgba[offset + 1] / bgG) * 255);
      const nb = Math.min(255, (rgba[offset + 2] / bgB) * 255);

      const luma = 0.299 * nr + 0.587 * ng + 0.114 * nb;
      const chroma = Math.max(nr, ng, nb) - Math.min(nr, ng, nb);

      if (luma >= 228 || (luma >= 210 && chroma < 24)) {
        rgba[offset] = 255;
        rgba[offset + 1] = 255;
        rgba[offset + 2] = 255;
      } else if (luma > 185 && chroma < 24) {
        const u = (luma - 185) / (228 - 185);
        const t = u * u * (3 - 2 * u);
        rgba[offset] = Math.round(nr + (255 - nr) * t);
        rgba[offset + 1] = Math.round(ng + (255 - ng) * t);
        rgba[offset + 2] = Math.round(nb + (255 - nb) * t);
      } else {
        rgba[offset] = Math.round(nr);
        rgba[offset + 1] = Math.round(ng);
        rgba[offset + 2] = Math.round(nb);
      }
      rgba[offset + 3] = 255;
    }
  }
}

function renderCroppedWhitenedCanvas(
  sourceCanvas: HTMLCanvasElement,
  box: NormalizedBox,
  maxEdge: number
): HTMLCanvasElement | null {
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
  if (!ctx) return null;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, targetW, targetH);

  const imageData = ctx.getImageData(0, 0, targetW, targetH);
  whitenPaperBackground(imageData.data, targetW, targetH);
  ctx.putImageData(imageData, 0, 0);

  return outCanvas;
}

export function cropBoxToThumbDataUrl(
  sourceCanvas: HTMLCanvasElement,
  box: NormalizedBox,
  maxEdge = 480,
  quality = 0.8
): string {
  const outCanvas = renderCroppedWhitenedCanvas(sourceCanvas, box, maxEdge);
  if (!outCanvas) return "";
  return outCanvas.toDataURL("image/jpeg", quality);
}

export async function cropBoxToJpegBlob(
  sourceCanvas: HTMLCanvasElement,
  box: NormalizedBox,
  maxEdge = 1800,
  quality = 0.9
): Promise<Blob> {
  const outCanvas = renderCroppedWhitenedCanvas(sourceCanvas, box, maxEdge);
  if (!outCanvas) {
    throw new Error("无法创建裁剪画布上下文");
  }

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
