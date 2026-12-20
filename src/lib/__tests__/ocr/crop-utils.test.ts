import { describe, expect, it } from "vitest";
import {
  MAX_IMAGE_BYTES,
  clampNormalizedBox,
  normalizedBoxToPixelRect,
  validateImageFileMeta,
  whitenPaperBackground,
} from "@/lib/ocr/crop-utils";

describe("src/lib/crop-utils.ts", () => {
  it("validates image mime types, filename fallback, and max file size", () => {
    expect(validateImageFileMeta("image/jpeg", 1024).ok).toBe(true);
    expect(validateImageFileMeta("image/jpg", 1024).ok).toBe(true);
    expect(validateImageFileMeta("image/png", 1024).ok).toBe(true);
    expect(validateImageFileMeta("image/webp", 1024).ok).toBe(true);
    expect(validateImageFileMeta("", 1024, "exam.png").ok).toBe(true);

    expect(validateImageFileMeta("application/pdf", 1024, "exam.pdf").ok).toBe(
      false
    );
    expect(validateImageFileMeta("", 1024, "notes.txt").ok).toBe(false);
    expect(validateImageFileMeta("image/jpeg", 0).ok).toBe(false);
    expect(validateImageFileMeta("image/jpeg", MAX_IMAGE_BYTES + 1).ok).toBe(
      false
    );
  });

  it("clamps normalized boxes and converts to non-overflowing pixel rects", () => {
    const clamped = clampNormalizedBox({
      x: -0.2,
      y: 0.99,
      width: 0.001,
      height: 0.5,
    });
    expect(clamped.x).toBe(0);
    expect(clamped.width).toBeGreaterThanOrEqual(0.03);
    expect(clamped.y + clamped.height).toBeLessThanOrEqual(1);

    const rect = normalizedBoxToPixelRect(
      { x: 0.85, y: 0.85, width: 0.4, height: 0.4 },
      1000,
      800
    );
    expect(rect.sx).toBeGreaterThanOrEqual(0);
    expect(rect.sy).toBeGreaterThanOrEqual(0);
    expect(rect.sx + rect.sw).toBeLessThanOrEqual(1000);
    expect(rect.sy + rect.sh).toBeLessThanOrEqual(800);
    expect(rect.sw).toBeGreaterThanOrEqual(1);
    expect(rect.sh).toBeGreaterThanOrEqual(1);
  });

  it("whitens off-white/shadowed paper background to pure white while keeping dark ink readable", () => {
    const width = 40;
    const height = 40;
    const rgba = new Uint8ClampedArray(width * height * 4);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const isText = x >= 12 && x <= 26 && y >= 14 && y <= 24;
        if (isText) {
          rgba[idx] = 30;
          rgba[idx + 1] = 30;
          rgba[idx + 2] = 30;
        } else {
          // Warm/shadowed off-white paper gradient
          rgba[idx] = 205 + Math.round((x / width) * 15);
          rgba[idx + 1] = 200 + Math.round((x / width) * 12);
          rgba[idx + 2] = 190 + Math.round((x / width) * 10);
        }
        rgba[idx + 3] = 255;
      }
    }

    whitenPaperBackground(rgba, width, height);

    // Corner paper background should become pure #FFFFFF
    const cornerIdx = (2 * width + 2) * 4;
    expect([rgba[cornerIdx], rgba[cornerIdx + 1], rgba[cornerIdx + 2]]).toEqual([
      255, 255, 255,
    ]);

    // Printed text block should stay dark
    const textIdx = (19 * width + 19) * 4;
    expect(rgba[textIdx]).toBeLessThan(80);
    expect(rgba[textIdx + 1]).toBeLessThan(80);
    expect(rgba[textIdx + 2]).toBeLessThan(80);
  });
});
