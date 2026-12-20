import type { PetSpriteState } from "./sprites";

export type PetState = PetSpriteState;
export type PetFacing = "left" | "right";
export type BubbleAlign = "left" | "center" | "right";

export interface PetPosition {
  x: number;
  y: number;
}

export interface PetBounds {
  width: number;
  height: number;
}

export interface StoredPetPosition {
  xRatio: number;
  yRatio: number;
}

export const PET_VISIBLE_STORAGE_KEY = "lc-pixel-pet-visible-v1";
export const PET_POS_STORAGE_KEY = "lc-pixel-pet-pos-v1";
export const PET_IDLE_SLEEP_MS = 25_000;
export const PET_DRAG_THRESHOLD_PX = 5;

export const DEFAULT_PET_X_RATIO = 0.66;
export const DEFAULT_PET_Y_RATIO = 0.8;
export const HAPPY_DURATION_MS = 3_200;
export const LAUNCH_CHEER_DURATION_MS = 3_800;
export const BUBBLE_DURATION_MS = 4_200;
export const NIGHT_SLEEP_DELAY_MS = 1_400;

const EDGE_PADDING_PX = 12;
const HUD_SAFE_TOP_PX = 104;
const FOOTER_SAFE_BOTTOM_PX = 68;

export const PET_CLICK_LINES: readonly string[] = [
  "点天上的 #001 错题号，拍照就能剪错题打印！",
  "点 #002 小盒子号，进森林工作台刷题听课文！",
  "点右边的发射塔，一起发射试验卫星吧 🚀",
  "岛上的小屋、工坊和发射记录板都能点开看哦！",
  "每天消灭几道错题，小河马能量 +100 ✨",
  "拖着我在小岛上巡逻吧，我有小喷气背包！",
  "试试切到白天或夜里，小岛天空会变样哦 🌙",
];

export const PET_LAUNCH_LINES: readonly string[] = [
  "哇！试验卫星起飞啦！3-2-1 冲鸭 🚀✨",
  "点火成功！给发射中心加满火箭燃料 🛰️",
  "耶！又一颗试验卫星飞向轨道啦！",
];

export const PET_WAKE_LINE = "唔…醒啦！像素小河马继续值班 ✨";
export const PET_NIGHT_SLEEP_LINE = "夜深了，小河马在岛边打个盹… Zzz";

/**
 * Clamp pet top-left coordinates cleanly inside the scene viewport bounds.
 */
export function clampPetPosition(
  pos: PetPosition,
  bounds: PetBounds,
  petSize: number,
  padding = EDGE_PADDING_PX
): PetPosition {
  const maxX = Math.max(padding, bounds.width - petSize - padding);
  const maxY = Math.max(padding, bounds.height - petSize - padding);
  return {
    x: Math.min(maxX, Math.max(padding, pos.x)),
    y: Math.min(maxY, Math.max(padding, pos.y)),
  };
}

/**
 * Convert normalized ratio (0..1) to clamped pixel coordinates inside bounds.
 */
export function ratioToPetPosition(
  ratio: StoredPetPosition,
  bounds: PetBounds,
  petSize: number
): PetPosition {
  const safeX = Number.isFinite(ratio.xRatio)
    ? Math.min(1, Math.max(0, ratio.xRatio))
    : DEFAULT_PET_X_RATIO;
  const safeY = Number.isFinite(ratio.yRatio)
    ? Math.min(1, Math.max(0, ratio.yRatio))
    : DEFAULT_PET_Y_RATIO;
  return clampPetPosition(
    {
      x: safeX * bounds.width - petSize / 2,
      y: safeY * bounds.height - petSize / 2,
    },
    bounds,
    petSize
  );
}

/**
 * Convert current pixel coordinates back to normalized ratios for resize/storage persistence.
 */
export function petPositionToRatio(
  pos: PetPosition,
  bounds: PetBounds,
  petSize: number
): StoredPetPosition {
  if (bounds.width <= 0 || bounds.height <= 0) {
    return { xRatio: DEFAULT_PET_X_RATIO, yRatio: DEFAULT_PET_Y_RATIO };
  }
  const xRatio = Math.min(1, Math.max(0, (pos.x + petSize / 2) / bounds.width));
  const yRatio = Math.min(1, Math.max(0, (pos.y + petSize / 2) / bounds.height));
  return {
    xRatio: Number(xRatio.toFixed(4)),
    yRatio: Number(yRatio.toFixed(4)),
  };
}

/**
 * Parse a persisted position JSON payload safely.
 */
export function parseStoredPetPosition(raw: string | null): StoredPetPosition | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredPetPosition>;
    if (
      typeof parsed.xRatio === "number" &&
      Number.isFinite(parsed.xRatio) &&
      typeof parsed.yRatio === "number" &&
      Number.isFinite(parsed.yRatio)
    ) {
      return {
        xRatio: Math.min(1, Math.max(0, parsed.xRatio)),
        yRatio: Math.min(1, Math.max(0, parsed.yRatio)),
      };
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Pick a safe speech bubble horizontal alignment so the bubble never clips off screen.
 */
export function getBubbleAlign(
  pos: PetPosition,
  bounds: PetBounds,
  petSize: number
): BubbleAlign {
  const centerX = pos.x + petSize / 2;
  if (centerX < 132) return "left";
  if (bounds.width > 0 && centerX > bounds.width - 132) return "right";
  return "center";
}

/**
 * Pick the next wandering waypoint near the island / current patrol band.
 */
export function pickNextWanderTarget(
  current: PetPosition,
  bounds: PetBounds,
  petSize: number,
  randomFn: () => number = Math.random
): PetPosition {
  const minX = EDGE_PADDING_PX + 8;
  const maxX = Math.max(minX, bounds.width - petSize - EDGE_PADDING_PX - 8);

  const islandMinY = Math.max(HUD_SAFE_TOP_PX, Math.round(bounds.height * 0.68));
  const islandMaxY = Math.max(
    islandMinY,
    Math.min(
      Math.round(bounds.height * 0.84) - petSize,
      bounds.height - petSize - FOOTER_SAFE_BOTTOM_PX
    )
  );

  // Stay near the user's chosen altitude if dragged higher, or patrol near the island/shore.
  const inUpperSky = current.y < islandMinY - 24;
  const bandMinY = inUpperSky
    ? Math.max(HUD_SAFE_TOP_PX, current.y - 34)
    : islandMinY;
  const bandMaxY = inUpperSky
    ? Math.min(islandMaxY, current.y + 42)
    : islandMaxY;

  const spanX = Math.min(220, Math.max(76, bounds.width * 0.28));
  let targetX = current.x + (randomFn() * 2 - 1) * spanX;
  if (Math.abs(targetX - current.x) < 38) {
    targetX = current.x + (current.x > bounds.width * 0.5 ? -68 : 68);
  }

  const targetY = bandMinY + randomFn() * Math.max(0, bandMaxY - bandMinY);

  return clampPetPosition(
    {
      x: Math.min(maxX, Math.max(minX, targetX)),
      y: targetY,
    },
    bounds,
    petSize
  );
}
