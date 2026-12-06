import type { NormalizedBox } from "@/lib/crop-utils";

interface InkBand {
  y0: number;
  y1: number;
}

function isRedGradingInk(r: number, g: number, b: number): boolean {
  return r > 80 && r - Math.max(g, b) > 18;
}

function buildBinaryInkMask(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): Uint8Array {
  const total = width * height;
  const lum = new Float32Array(total);
  const suppressed = new Uint8Array(total);

  for (let i = 0; i < total; i++) {
    const offset = i * 4;
    const r = rgba[offset];
    const g = rgba[offset + 1];
    const b = rgba[offset + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    lum[i] = l;
    if (isRedGradingInk(r, g, b)) {
      suppressed[i] = 1;
    }
  }

  // Summed-area table (integral image) for fast local adaptive thresholding
  const integral = new Float64Array((width + 1) * (height + 1));
  const stride = width + 1;
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const rowBase = (y + 1) * stride;
    const prevBase = y * stride;
    const lumBase = y * width;
    for (let x = 0; x < width; x++) {
      rowSum += lum[lumBase + x];
      integral[rowBase + x + 1] = integral[prevBase + x + 1] + rowSum;
    }
  }

  const radius = Math.max(8, Math.min(20, Math.round(width * 0.03)));
  const mask = new Uint8Array(total);
  const borderX = Math.round(width * 0.025);
  const borderY = Math.round(height * 0.025);

  for (let y = borderY; y < height - borderY; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    for (let x = borderX; x < width - borderX; x++) {
      const idx = y * width + x;
      if (suppressed[idx]) continue;

      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[(y1 + 1) * stride + (x1 + 1)] -
        integral[y0 * stride + (x1 + 1)] -
        integral[(y1 + 1) * stride + x0] +
        integral[y0 * stride + x0];
      const localMean = sum / area;

      if (localMean - lum[idx] > 22 && lum[idx] < 215) {
        mask[idx] = 1;
      }
    }
  }

  return mask;
}

function detectTwoColumnSplit(
  mask: Uint8Array,
  width: number,
  height: number
): number | null {
  const startX = Math.floor(width * 0.43);
  const endX = Math.ceil(width * 0.57);
  const startY = Math.floor(height * 0.06);
  const endY = Math.ceil(height * 0.94);
  const activeHeight = Math.max(1, endY - startY);

  let bestX = -1;
  let minDensity = Infinity;
  let totalColDensity = 0;
  let counted = 0;

  for (let x = Math.floor(width * 0.15); x < Math.ceil(width * 0.85); x++) {
    let colInk = 0;
    for (let y = startY; y < endY; y++) {
      if (mask[y * width + x]) colInk++;
    }
    const density = colInk / activeHeight;
    totalColDensity += density;
    counted++;
    if (x >= startX && x <= endX && density < minDensity) {
      minDensity = density;
      bestX = x;
    }
  }

  const avgDensity = counted > 0 ? totalColDensity / counted : 0;
  // Require a genuinely clean vertical gutter across at least ~1.5% width
  if (bestX >= 0 && minDensity < 0.008 && avgDensity > 0.025) {
    let cleanCount = 0;
    const halfGutter = Math.max(2, Math.round(width * 0.008));
    for (
      let gx = Math.max(startX, bestX - halfGutter);
      gx <= Math.min(endX, bestX + halfGutter);
      gx++
    ) {
      let colInk = 0;
      for (let y = startY; y < endY; y++) {
        if (mask[y * width + gx]) colInk++;
      }
      if (colInk / activeHeight < 0.01) cleanCount++;
    }
    if (cleanCount >= halfGutter) {
      return bestX;
    }
  }

  return null;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function segmentColumn(
  mask: Uint8Array,
  imgWidth: number,
  imgHeight: number,
  colX0: number,
  colX1: number
): NormalizedBox[] {
  const colWidth = colX1 - colX0;
  if (colWidth <= 10) return [];

  const leftEnd = colX0 + Math.max(1, Math.round(colWidth * 0.46));
  const leftWidth = Math.max(1, leftEnd - colX0);

  const rowDensity = new Float32Array(imgHeight);
  const leftRowDensity = new Float32Array(imgHeight);
  for (let y = 0; y < imgHeight; y++) {
    let ink = 0;
    let leftInk = 0;
    const rowBase = y * imgWidth;
    for (let x = colX0; x < colX1; x++) {
      if (mask[rowBase + x]) {
        ink++;
        if (x < leftEnd) leftInk++;
      }
    }
    rowDensity[y] = ink / colWidth;
    leftRowDensity[y] = leftInk / leftWidth;
  }

  // A row acts as a potential horizontal break when full density is near zero,
  // OR when the left stem region is blank while overall density is low (allowing right-side diagrams/footnotes).
  const isBreakRow = (y: number): boolean =>
    rowDensity[y] < 0.008 ||
    (leftRowDensity[y] < 0.008 && rowDensity[y] < 0.032);

  // Build initial content runs separated by break valleys of >= ~0.75% height
  const minGapRows = Math.max(5, Math.round(imgHeight * 0.0075));
  const rawBands: InkBand[] = [];
  let inContent = false;
  let contentStart = 0;
  let gapStreak = 0;

  for (let y = 0; y < imgHeight; y++) {
    const gap = isBreakRow(y);
    if (!gap) {
      if (!inContent) {
        inContent = true;
        contentStart = y;
      }
      gapStreak = 0;
    } else if (inContent) {
      gapStreak++;
      if (gapStreak >= minGapRows) {
        const end = y - gapStreak + 1;
        if (end - contentStart >= Math.max(2, Math.round(imgHeight * 0.004))) {
          rawBands.push({ y0: contentStart, y1: end });
        }
        inContent = false;
        gapStreak = 0;
      }
    }
  }
  if (inContent) {
    const end = imgHeight - gapStreak;
    if (end - contentStart >= Math.max(2, Math.round(imgHeight * 0.004))) {
      rawBands.push({ y0: contentStart, y1: end });
    }
  }

  if (rawBands.length === 0) return [];

  // Merge small single-line sub-bands (e.g., option rows or section headers) into their closer neighbor
  // so multi-line questions stay whole, while preserving standalone blocks separated by clear gaps.
  const bands: InkBand[] = rawBands.map((b) => ({ ...b }));
  const minQuestionHeight = imgHeight * 0.068;
  const maxMergeGap = imgHeight * 0.032;

  let changed = true;
  while (changed && bands.length > 1) {
    changed = false;
    for (let i = 0; i < bands.length; i++) {
      const h = bands[i].y1 - bands[i].y0;
      if (h >= minQuestionHeight) continue;

      const prevGap = i > 0 ? bands[i].y0 - bands[i - 1].y1 : Infinity;
      const nextGap =
        i < bands.length - 1 ? bands[i + 1].y0 - bands[i].y1 : Infinity;
      const bestGap = Math.min(prevGap, nextGap);
      if (bestGap >= maxMergeGap) continue;

      if (prevGap <= nextGap && i > 0) {
        bands[i - 1].y1 = bands[i].y1;
        bands.splice(i, 1);
      } else if (i < bands.length - 1) {
        bands[i + 1].y0 = bands[i].y0;
        bands.splice(i, 1);
      }
      changed = true;
      break;
    }
  }

  // Filter noise blocks and tighten horizontal bounds per block
  const boxes: NormalizedBox[] = [];
  const padX = 0.015;
  const padY = 0.006;

  for (const band of bands) {
    const bandHeight = band.y1 - band.y0;
    if (bandHeight < imgHeight * 0.028) continue;

    // Vertical projection inside the band to find tight X range
    let left = colX1;
    let right = colX0;
    const minColInkInBand = Math.max(1, Math.round(bandHeight * 0.012));

    for (let x = colX0; x < colX1; x++) {
      let colInk = 0;
      for (let y = band.y0; y < band.y1; y++) {
        if (mask[y * imgWidth + x]) colInk++;
      }
      if (colInk >= minColInkInBand) {
        if (x < left) left = x;
        if (x > right) right = x;
      }
    }

    if (right <= left) continue;
    const boxW = right - left + 1;
    if (boxW < colWidth * 0.08) continue;

    const nx = Math.max(0, left / imgWidth - padX);
    const ny = Math.max(0, band.y0 / imgHeight - padY);
    const nRight = Math.min(1, (right + 1) / imgWidth + padX);
    const nBottom = Math.min(1, band.y1 / imgHeight + padY);

    boxes.push({
      x: nx,
      y: ny,
      width: Math.max(0.03, nRight - nx),
      height: Math.max(0.03, nBottom - ny),
    });
  }

  return boxes;
}

export function segmentImagePixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): NormalizedBox[] {
  if (width < 20 || height < 20 || rgba.length < width * height * 4) {
    return [];
  }

  const mask = buildBinaryInkMask(rgba, width, height);
  const splitX = detectTwoColumnSplit(mask, width, height);

  const rawBoxes =
    splitX !== null
      ? [
          ...segmentColumn(mask, width, height, 0, splitX),
          ...segmentColumn(mask, width, height, splitX, width),
        ]
      : segmentColumn(mask, width, height, 0, width);

  return rawBoxes.slice(0, 20);
}

export function detectQuestionBoxesLocally(
  sourceCanvas: HTMLCanvasElement
): NormalizedBox[] {
  const maxWidth = 640;
  const scale = Math.min(1, maxWidth / Math.max(1, sourceCanvas.width));
  const w = Math.max(1, Math.round(sourceCanvas.width * scale));
  const h = Math.max(1, Math.round(sourceCanvas.height * scale));

  const workCanvas = document.createElement("canvas");
  workCanvas.width = w;
  workCanvas.height = h;
  const ctx = workCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];

  ctx.drawImage(sourceCanvas, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  return segmentImagePixels(imageData.data, w, h);
}
