import { describe, expect, it } from "vitest";
import { segmentImagePixels } from "@/lib/ocr/local-segment";

function createCanvasBuffer(width: number, height: number): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    buf[o] = 242;
    buf[o + 1] = 242;
    buf[o + 2] = 240;
    buf[o + 3] = 255;
  }
  return buf;
}

function drawRect(
  buf: Uint8ClampedArray,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  r: number,
  g: number,
  b: number
) {
  for (let y = Math.max(0, y0); y < Math.min(height, y1); y++) {
    for (let x = Math.max(0, x0); x < Math.min(width, x1); x++) {
      const o = (y * width + x) * 4;
      buf[o] = r;
      buf[o + 1] = g;
      buf[o + 2] = b;
    }
  }
}

function drawRedDiagonalCheckmark(
  buf: Uint8ClampedArray,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let s = 0; s <= steps; s++) {
    const t = steps === 0 ? 0 : s / steps;
    const x = Math.round(x0 + (x1 - x0) * t);
    const y = Math.round(y0 + (y1 - y0) * t);
    drawRect(buf, width, height, x - 2, y - 1, x + 2, y + 1, 195, 45, 45);
  }
}

describe("src/lib/local-segment.ts", () => {
  it("returns empty array for blank white image", () => {
    const buf = createCanvasBuffer(300, 400);
    expect(segmentImagePixels(buf, 300, 400)).toEqual([]);
  });

  it("segments 3 vertical questions cleanly even with crossing red checkmarks", () => {
    const w = 400;
    const h = 600;
    const buf = createCanvasBuffer(w, h);

    // Question 1 (y: 40..150) with internal 5px line spacing
    drawRect(buf, w, h, 40, 40, 340, 56, 30, 30, 30);
    drawRect(buf, w, h, 40, 62, 310, 78, 30, 30, 30);
    drawRect(buf, w, h, 40, 84, 330, 145, 30, 30, 30);

    // Question 2 (y: 200..320)
    drawRect(buf, w, h, 40, 200, 350, 218, 30, 30, 30);
    drawRect(buf, w, h, 40, 224, 320, 240, 30, 30, 30);
    drawRect(buf, w, h, 40, 246, 340, 315, 30, 30, 30);

    // Question 3 (y: 380..520)
    drawRect(buf, w, h, 40, 380, 345, 398, 30, 30, 30);
    drawRect(buf, w, h, 40, 404, 330, 520, 30, 30, 30);

    // Red teacher checkmark crossing from Q1 across the gap into Q2
    drawRedDiagonalCheckmark(buf, w, h, 180, 120, 260, 220);

    const boxes = segmentImagePixels(buf, w, h);
    expect(boxes).toHaveLength(3);
    expect(boxes[0].y).toBeLessThan(boxes[1].y);
    expect(boxes[1].y).toBeLessThan(boxes[2].y);
  });

  it("detects 2-column exam layout and segments both columns", () => {
    const w = 500;
    const h = 500;
    const buf = createCanvasBuffer(w, h);

    // Left column (x: 30..210) -> 2 questions
    drawRect(buf, w, h, 30, 40, 210, 140, 25, 25, 25);
    drawRect(buf, w, h, 30, 210, 210, 340, 25, 25, 25);

    // Right column (x: 290..470) -> 2 questions
    drawRect(buf, w, h, 290, 50, 470, 170, 25, 25, 25);
    drawRect(buf, w, h, 290, 240, 470, 390, 25, 25, 25);

    const boxes = segmentImagePixels(buf, w, h);
    expect(boxes).toHaveLength(4);
    expect(boxes[0].x).toBeLessThan(0.45);
    expect(boxes[2].x).toBeGreaterThan(0.45);
  });
});
