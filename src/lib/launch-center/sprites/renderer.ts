import { PALETTE } from "./palettes";

export function getSpriteSize(rows: readonly string[]): { width: number; height: number } {
  return {
    width: rows[0]?.length ?? 0,
    height: rows.length,
  };
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  rows: readonly string[],
  x: number,
  y: number,
  palette: Record<string, string>
): void {
  for (let j = 0; j < rows.length; j += 1) {
    const row = rows[j];
    for (let i = 0; i < row.length; i += 1) {
      const ch = row[i];
      if (ch === ".") continue;
      ctx.fillStyle = palette[ch] || PALETTE[ch];
      ctx.fillRect(x + i, y + j, 1, 1);
    }
  }
}

export function renderSpriteToCanvas(
  canvas: HTMLCanvasElement,
  rows: readonly string[],
  palette: Record<string, string>
): void {
  const { width, height } = getSpriteSize(rows);
  if (width <= 0 || height <= 0) return;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);
  drawSprite(ctx, rows, 0, 0, palette);
}

export function spriteToSvg(
  rows: readonly string[],
  palette: Record<string, string>
): string {
  const { width, height } = getSpriteSize(rows);
  const rects: string[] = [];
  for (let y = 0; y < height; y += 1) {
    const row = rows[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === ".") {
        x += 1;
        continue;
      }
      const color = palette[ch] || PALETTE[ch];
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) {
        run += 1;
      }
      rects.push(`<rect x="${x}" y="${y}" width="${run}" height="1" fill="${color}"/>`);
      x += run;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${rects.join("")}</svg>`;
}

export function drawPixelEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string
): void {
  ctx.fillStyle = color;
  for (let y = -ry; y <= ry; y += 1) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
    ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1);
  }
}

export function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
