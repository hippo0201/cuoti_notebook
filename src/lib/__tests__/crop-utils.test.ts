import { describe, expect, it } from "vitest";
import {
  MAX_IMAGE_BYTES,
  clampNormalizedBox,
  normalizedBoxToPixelRect,
  validateImageFileMeta,
} from "@/lib/crop-utils";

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
});
