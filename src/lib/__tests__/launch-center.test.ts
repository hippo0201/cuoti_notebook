import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  daysInOrbit,
  formatCnDate,
  formatDotDate,
  LAUNCH_CENTER,
  padNo,
} from "@/lib/launch-center/config";
import { computeSafeOrbitLayout } from "@/lib/launch-center/engine";
import {
  FAVICON_SPRITE,
  getSpriteSize,
  HUD_ICONS,
  HUD_PALETTE,
  KID_PALETTE,
  PALETTE,
  PET_PALETTE,
  PET_SPRITES,
  SAT_PALETTE,
  SAT_SPRITES,
  SPRITES,
  spriteToSvg,
} from "@/lib/launch-center/sprites";
import {
  clampPetPosition,
  getBubbleAlign,
  parseStoredPetPosition,
  PET_CLICK_LINES,
  PET_LAUNCH_LINES,
  petPositionToRatio,
  pickNextWanderTarget,
  ratioToPetPosition,
} from "@/components/launch-center/PixelPet";

function assertValidCharacterMatrix(
  name: string,
  rows: readonly string[],
  palette: Record<string, string>
) {
  expect(rows.length, `${name} should have rows`).toBeGreaterThan(0);
  const width = rows[0].length;
  expect(width, `${name} should have non-zero width`).toBeGreaterThan(0);
  for (let y = 0; y < rows.length; y += 1) {
    const row = rows[y];
    expect(row.length, `${name} row ${y} length mismatch`).toBe(width);
    for (const ch of row) {
      if (ch === "." || ch === "y") continue;
      expect(
        palette[ch] || PALETTE[ch],
        `${name} uses unmapped palette char '${ch}'`
      ).toBeDefined();
    }
  }
}

describe("launch-center config & helpers", () => {
  it("formats mission numbers and dates accurately", () => {
    expect(padNo(1)).toBe("001");
    expect(padNo(12)).toBe("012");
    expect(formatCnDate("2026-12-06")).toBe("2026 年 12 月 6 日");
    expect(formatDotDate("2026-12-06")).toBe("2026.12.06");
  });

  it("computes non-negative days in orbit", () => {
    expect(daysInOrbit("2026-12-06", new Date(2026, 11, 19))).toBe(13);
    expect(daysInOrbit("2026-12-25", new Date(2026, 11, 19))).toBe(0);
  });

  it("keeps #001 错题号 and #002 小盒子号 in orbit using pure character-grid sprite IDs", () => {
    const cuoti = LAUNCH_CENTER.apps.find((a) => a.id === "cuoti");
    expect(cuoti).toBeDefined();
    expect(cuoti?.no).toBe(1);
    expect(cuoti?.stage).toBe("orbit");
    expect(cuoti?.url).toBe("/mistakes");
    expect(cuoti?.sprite).toBe("cuoti");
    expect(cuoti?.payload).toHaveLength(4);

    const xiaobox = LAUNCH_CENTER.apps.find((a) => a.id === "xiaobox");
    expect(xiaobox).toBeDefined();
    expect(xiaobox?.no).toBe(2);
    expect(xiaobox?.stage).toBe("orbit");
    expect(xiaobox?.url).toBe("/xiaobox/index.html");
    expect(xiaobox?.sprite).toBe("xiaobox");
    expect(xiaobox?.payload).toHaveLength(4);
  });
});

describe("launch-center pure character-grid & palette sprites", () => {
  it("validates every island, satellite, desktop pet, and favicon character matrix", () => {
    for (const [name, rows] of Object.entries(SPRITES)) {
      const pal = name.startsWith("kid") ? KID_PALETTE : PALETTE;
      assertValidCharacterMatrix(`SPRITES.${name}`, rows, pal);
    }

    for (const [name, rows] of Object.entries(SAT_SPRITES)) {
      assertValidCharacterMatrix(`SAT_SPRITES.${name}`, rows, SAT_PALETTE);
    }

    for (const [name, rows] of Object.entries(PET_SPRITES)) {
      assertValidCharacterMatrix(`PET_SPRITES.${name}`, rows, PET_PALETTE);
      expect(getSpriteSize(rows)).toEqual({ width: 24, height: 24 });
    }

    for (const [name, rows] of Object.entries(HUD_ICONS)) {
      assertValidCharacterMatrix(`HUD_ICONS.${name}`, rows, HUD_PALETTE);
      expect(getSpriteSize(rows)).toEqual({ width: 12, height: 12 });
    }

    assertValidCharacterMatrix("FAVICON_SPRITE", FAVICON_SPRITE, PALETTE);
    const svg = spriteToSvg(FAVICON_SPRITE, PALETTE);
    expect(svg).toContain('shape-rendering="crispEdges"');
    expect(svg).toContain('viewBox="0 0 16 16"');
  });

  it("contains zero raster PNG/JPG/WebP assets under public/launch-center and keeps generated favicon.svg", () => {
    const lcDir = path.join(process.cwd(), "public", "launch-center");
    const walk = (dir: string): string[] => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const files: string[] = [];
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          files.push(...walk(full));
        } else {
          files.push(full);
        }
      }
      return files;
    };

    const allFiles = walk(lcDir);
    const rasterFiles = allFiles.filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f));
    expect(rasterFiles).toEqual([]);

    const faviconPath = path.join(lcDir, "favicon.svg");
    expect(fs.existsSync(faviconPath)).toBe(true);
    expect(fs.readFileSync(faviconPath, "utf8").trim()).toBe(
      spriteToSvg(FAVICON_SPRITE, PALETTE)
    );
  });
});

describe("launch-center PixelPet helpers", () => {
  it("provides rich interactive dialogue lines and 4 pure character-grid poses", () => {
    expect(Object.keys(PET_SPRITES).sort()).toEqual(["happy", "idle", "move", "sleep"]);
    expect(PET_CLICK_LINES.length).toBeGreaterThanOrEqual(5);
    expect(PET_LAUNCH_LINES.length).toBeGreaterThanOrEqual(3);
  });

  it("clamps pet positions cleanly inside viewport bounds", () => {
    const bounds = { width: 500, height: 800 };
    expect(clampPetPosition({ x: -50, y: -20 }, bounds, 72, 12)).toEqual({
      x: 12,
      y: 12,
    });
    expect(clampPetPosition({ x: 900, y: 950 }, bounds, 72, 12)).toEqual({
      x: 416,
      y: 716,
    });
    expect(clampPetPosition({ x: 200.5, y: 500.25 }, bounds, 72, 12)).toEqual({
      x: 200.5,
      y: 500.25,
    });
  });

  it("round-trips normalized ratios and parses persisted positions safely", () => {
    const bounds = { width: 1440, height: 844 };
    const ratio = petPositionToRatio({ x: 1114, y: 612 }, bounds, 96);
    expect(ratio.xRatio).toBeGreaterThan(0.7);
    expect(ratio.yRatio).toBeGreaterThan(0.7);

    const restored = ratioToPetPosition(ratio, bounds, 96);
    expect(Math.abs(restored.x - 1114)).toBeLessThanOrEqual(1);
    expect(Math.abs(restored.y - 612)).toBeLessThanOrEqual(1);

    expect(parseStoredPetPosition(JSON.stringify({ xRatio: 0.5, yRatio: 0.8 }))).toEqual({
      xRatio: 0.5,
      yRatio: 0.8,
    });
    expect(parseStoredPetPosition("{invalid")).toBeNull();
    expect(parseStoredPetPosition(JSON.stringify({ xRatio: "bad", yRatio: 0.5 }))).toBeNull();
  });

  it("chooses non-clipping speech bubble alignment near screen edges", () => {
    const bounds = { width: 500, height: 800 };
    expect(getBubbleAlign({ x: 20, y: 500 }, bounds, 72)).toBe("left");
    expect(getBubbleAlign({ x: 220, y: 500 }, bounds, 72)).toBe("center");
    expect(getBubbleAlign({ x: 410, y: 500 }, bounds, 72)).toBe("right");
  });

  it("picks autonomous wander targets inside the safe scene bounds", () => {
    const bounds = { width: 1200, height: 800 };
    const next = pickNextWanderTarget({ x: 800, y: 620 }, bounds, 96, () => 0.25);
    expect(next.x).toBeGreaterThanOrEqual(12);
    expect(next.x).toBeLessThanOrEqual(1200 - 96 - 12);
    expect(next.y).toBeGreaterThanOrEqual(104);
    expect(next.y).toBeLessThanOrEqual(800 - 96 - 12);
  });
});

describe("launch-center orbit bounds safety", () => {
  it("keeps both #001 and #002 satellites 100% inside mobile and desktop viewports across full 360° orbit", () => {
    const viewports = [
      { cw: 375, ch: 667 },
      { cw: 390, ch: 844 },
      { cw: 500, ch: 889 },
      { cw: 768, ch: 1024 },
      { cw: 1440, ch: 900 },
    ];

    const maxGridWidth = Math.max(
      getSpriteSize(SAT_SPRITES.cuoti).width,
      getSpriteSize(SAT_SPRITES.xiaobox).width
    );

    for (const { cw, ch } of viewports) {
      const scale = Math.max(2, Math.min(6, Math.round(Math.min(ch / 165, cw / 180))));
      const W = Math.ceil(cw / scale);
      const H = Math.ceil(ch / scale);
      const depth = Math.max(44, Math.min(90, Math.round(H * 0.28)));
      const seaY = H - depth;
      const cx = Math.round(W / 2);
      const pixelMult = scale >= 4 ? 3 : 2;
      const satWidth = maxGridWidth * pixelMult;

      const orbit = computeSafeOrbitLayout({
        cw,
        ch,
        W,
        seaY,
        scale,
        cx,
        maxSatWidthPx: satWidth,
        ringCount: 2,
      });

      const maxScaledHalfW = (satWidth * 1.04) / 2;

      for (let ringIndex = 0; ringIndex < 2; ringIndex += 1) {
        const rx = orbit.rx + ringIndex * orbit.ringStepX;
        const ry = orbit.ry + ringIndex * orbit.ringStepY;

        for (let deg = 0; deg < 360; deg += 5) {
          const angle = (deg * Math.PI) / 180;
          const ex = rx * Math.cos(angle);
          const ey = ry * Math.sin(angle);
          const wx = orbit.cx + ex * Math.cos(orbit.tilt) - ey * Math.sin(orbit.tilt);
          const centerCssX = wx * scale;
          const leftEdge = centerCssX - maxScaledHalfW;
          const rightEdge = centerCssX + maxScaledHalfW;

          expect(leftEdge, `Left clip on ${cw}x${ch} ring=${ringIndex} deg=${deg}`).toBeGreaterThanOrEqual(8);
          expect(rightEdge, `Right clip on ${cw}x${ch} ring=${ringIndex} deg=${deg}`).toBeLessThanOrEqual(cw - 8);
        }
      }
    }
  });
});
