"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  PET_PALETTE,
  PET_SPRITES,
  type PetSpriteState,
  type SkyThemeName,
} from "@/lib/launch-center/sprites";
import { PixelSprite } from "./PixelSprite";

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

const DEFAULT_X_RATIO = 0.66;
const DEFAULT_Y_RATIO = 0.8;
const HAPPY_DURATION_MS = 3_200;
const LAUNCH_CHEER_DURATION_MS = 3_800;
const BUBBLE_DURATION_MS = 4_200;
const NIGHT_SLEEP_DELAY_MS = 1_400;
const EDGE_PADDING_PX = 12;
const HUD_SAFE_TOP_PX = 104;
const SCROLL_HINT_SAFE_BOTTOM_PX = 68;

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
    : DEFAULT_X_RATIO;
  const safeY = Number.isFinite(ratio.yRatio)
    ? Math.min(1, Math.max(0, ratio.yRatio))
    : DEFAULT_Y_RATIO;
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
    return { xRatio: DEFAULT_X_RATIO, yRatio: DEFAULT_Y_RATIO };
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
      bounds.height - petSize - SCROLL_HINT_SAFE_BOTTOM_PX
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

interface PixelPetProps {
  containerRef: React.RefObject<HTMLElement | null>;
  themeName: SkyThemeName;
  launchTrigger: number;
  visible: boolean;
}

export function PixelPet({
  containerRef,
  themeName,
  launchTrigger,
  visible,
}: PixelPetProps) {
  const [petState, setPetState] = useState<PetState>("idle");
  const [facing, setFacing] = useState<PetFacing>("left");
  const [position, setPosition] = useState<PetPosition>({ x: 0, y: 0 });
  const [bounds, setBounds] = useState<PetBounds>({ width: 0, height: 0 });
  const [ready, setReady] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  const posRef = useRef<PetPosition>({ x: 0, y: 0 });
  const renderedPosRef = useRef<PetPosition>({ x: -9999, y: -9999 });
  const ratioRef = useRef<StoredPetPosition>({
    xRatio: DEFAULT_X_RATIO,
    yRatio: DEFAULT_Y_RATIO,
  });
  const boundsRef = useRef<PetBounds>({ width: 0, height: 0 });
  const petSizeRef = useRef<number>(48);
  const stateRef = useRef<PetState>("idle");
  const draggingRef = useRef(false);
  const reduceMotionRef = useRef(false);
  const lastInteractionRef = useRef<number>(Date.now());
  const clickIdxRef = useRef(0);
  const launchIdxRef = useRef(0);
  const prevThemeRef = useRef<SkyThemeName | null>(null);
  const prevLaunchTriggerRef = useRef<number>(launchTrigger);
  const prevVisibleRef = useRef<boolean>(visible);
  const suppressNextClickRef = useRef(false);

  const happyTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const nightSleepTimerRef = useRef<number | null>(null);

  const dragStartRef = useRef<{
    pointerId: number;
    clientX: number;
    clientY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const wanderRef = useRef<{
    target: PetPosition | null;
    nextDecisionAt: number;
  }>({
    target: null,
    nextDecisionAt: 0,
  });

  const updatePetState = useCallback((next: PetState) => {
    stateRef.current = next;
    setPetState(next);
  }, []);

  const updatePosition = useCallback((next: PetPosition) => {
    posRef.current = next;
    const rx = Math.round(next.x);
    const ry = Math.round(next.y);
    if (renderedPosRef.current.x !== rx || renderedPosRef.current.y !== ry) {
      renderedPosRef.current = { x: rx, y: ry };
      setPosition({ x: rx, y: ry });
    }
  }, []);

  const clearScheduledTimers = useCallback(() => {
    if (happyTimerRef.current) {
      window.clearTimeout(happyTimerRef.current);
      happyTimerRef.current = null;
    }
    if (bubbleTimerRef.current) {
      window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
    if (nightSleepTimerRef.current) {
      window.clearTimeout(nightSleepTimerRef.current);
      nightSleepTimerRef.current = null;
    }
  }, []);

  const showBubble = useCallback((text: string, durationMs = BUBBLE_DURATION_MS) => {
    setBubbleText(text);
    if (bubbleTimerRef.current) {
      window.clearTimeout(bubbleTimerRef.current);
    }
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubbleText(null);
      bubbleTimerRef.current = null;
    }, durationMs);
  }, []);

  const triggerHappy = useCallback(
    (text: string, durationMs = HAPPY_DURATION_MS) => {
      lastInteractionRef.current = Date.now();
      if (nightSleepTimerRef.current) {
        window.clearTimeout(nightSleepTimerRef.current);
        nightSleepTimerRef.current = null;
      }
      wanderRef.current.target = null;
      wanderRef.current.nextDecisionAt = performance.now() + durationMs + 1_600;
      updatePetState("happy");
      showBubble(text, Math.max(BUBBLE_DURATION_MS, durationMs + 600));

      if (happyTimerRef.current) {
        window.clearTimeout(happyTimerRef.current);
      }
      happyTimerRef.current = window.setTimeout(() => {
        if (!draggingRef.current && stateRef.current === "happy") {
          updatePetState("idle");
        }
        happyTimerRef.current = null;
      }, durationMs);
    },
    [showBubble, updatePetState]
  );

  // Track prefers-reduced-motion dynamically.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      reduceMotionRef.current = mq.matches;
      setReduceMotion(mq.matches);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Measure container, restore persisted position, and keep clamped on resize.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const stored = parseStoredPetPosition(
      window.localStorage.getItem(PET_POS_STORAGE_KEY)
    );
    if (stored) {
      ratioRef.current = stored;
    }

    const syncBounds = (isInitial: boolean) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const nextBounds = { width: rect.width, height: rect.height };
      const nextSize = rect.width <= 720 ? 36 : 48;
      boundsRef.current = nextBounds;
      petSizeRef.current = nextSize;
      setBounds(nextBounds);

      const nextPos = isInitial
        ? ratioToPetPosition(ratioRef.current, nextBounds, nextSize)
        : clampPetPosition(posRef.current, nextBounds, nextSize);

      updatePosition(nextPos);
      ratioRef.current = petPositionToRatio(nextPos, nextBounds, nextSize);
      if (isInitial) {
        setReady(true);
      }
    };

    syncBounds(true);

    const ro = new ResizeObserver(() => {
      syncBounds(false);
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
    };
  }, [containerRef, updatePosition]);

  // Wake up cleanly whenever the pet is toggled back on via HUD.
  useEffect(() => {
    if (!prevVisibleRef.current && visible) {
      lastInteractionRef.current = Date.now();
      wanderRef.current.target = null;
      if (stateRef.current === "sleep") {
        updatePetState("idle");
      }
      showBubble("小河马回来报到啦 ✨", 2_800);
    }
    prevVisibleRef.current = visible;
  }, [visible, showBubble, updatePetState]);

  // React immediately when Launch Tower launches a test satellite.
  useEffect(() => {
    if (launchTrigger <= prevLaunchTriggerRef.current) return;
    prevLaunchTriggerRef.current = launchTrigger;
    if (!visible) return;

    const line = PET_LAUNCH_LINES[launchIdxRef.current % PET_LAUNCH_LINES.length];
    launchIdxRef.current += 1;
    triggerHappy(line, LAUNCH_CHEER_DURATION_MS);
  }, [launchTrigger, visible, triggerHappy]);

  // React to manual Day/Night theme switch: doze off cozily when switched to night, wake on day.
  useEffect(() => {
    if (prevThemeRef.current === null) {
      prevThemeRef.current = themeName;
      return;
    }
    if (prevThemeRef.current === themeName) return;
    prevThemeRef.current = themeName;

    if (!visible) return;

    if (nightSleepTimerRef.current) {
      window.clearTimeout(nightSleepTimerRef.current);
      nightSleepTimerRef.current = null;
    }

    if (themeName === "night") {
      nightSleepTimerRef.current = window.setTimeout(() => {
        if (!draggingRef.current && stateRef.current !== "happy") {
          wanderRef.current.target = null;
          updatePetState("sleep");
          showBubble(PET_NIGHT_SLEEP_LINE, 3_600);
        }
        nightSleepTimerRef.current = null;
      }, NIGHT_SLEEP_DELAY_MS);
    } else if (stateRef.current === "sleep") {
      lastInteractionRef.current = Date.now();
      updatePetState("idle");
      showBubble("天亮啦！继续守护发射中心 ☀️", 3_200);
    }
  }, [themeName, visible, showBubble, updatePetState]);

  // Autonomous gentle wandering + idle sleep check.
  useEffect(() => {
    if (!visible || !ready) return;

    let rafId = 0;
    let lastNow = performance.now();
    wanderRef.current.nextDecisionAt = lastNow + 2_200;

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      const currentState = stateRef.current;

      if (!draggingRef.current && currentState !== "happy") {
        const idleElapsed = Date.now() - lastInteractionRef.current;

        if (currentState !== "sleep" && idleElapsed >= PET_IDLE_SLEEP_MS) {
          wanderRef.current.target = null;
          updatePetState("sleep");
        } else if (currentState !== "sleep" && !reduceMotionRef.current) {
          const target = wanderRef.current.target;
          if (target) {
            const dx = target.x - posRef.current.x;
            const dy = target.y - posRef.current.y;
            const dist = Math.hypot(dx, dy);

            if (dist <= 3) {
              updatePosition(target);
              ratioRef.current = petPositionToRatio(
                target,
                boundsRef.current,
                petSizeRef.current
              );
              wanderRef.current.target = null;
              wanderRef.current.nextDecisionAt = now + 3_200 + Math.random() * 2_800;
              if (stateRef.current !== "idle") {
                updatePetState("idle");
              }
            } else {
              const speed = 46;
              const moveStep = Math.min(dist, speed * dt);
              const nextPos = clampPetPosition(
                {
                  x: posRef.current.x + (dx / dist) * moveStep,
                  y: posRef.current.y + (dy / dist) * moveStep,
                },
                boundsRef.current,
                petSizeRef.current
              );
              updatePosition(nextPos);
              if (Math.abs(dx) > 2) {
                setFacing(dx >= 0 ? "right" : "left");
              }
              if (stateRef.current !== "move") {
                updatePetState("move");
              }
            }
          } else if (now >= wanderRef.current.nextDecisionAt) {
            const nextTarget = pickNextWanderTarget(
              posRef.current,
              boundsRef.current,
              petSizeRef.current
            );
            wanderRef.current.target = nextTarget;
            const dx = nextTarget.x - posRef.current.x;
            if (Math.abs(dx) > 2) {
              setFacing(dx >= 0 ? "right" : "left");
            }
            updatePetState("move");
          }
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [visible, ready, updatePetState, updatePosition]);

  // Cleanup timers on unmount.
  useEffect(() => {
    return () => {
      clearScheduledTimers();
    };
  }, [clearScheduledTimers]);

  const handlePetInteract = useCallback(() => {
    if (stateRef.current === "sleep") {
      triggerHappy(PET_WAKE_LINE, HAPPY_DURATION_MS);
      return;
    }
    const line = PET_CLICK_LINES[clickIdxRef.current % PET_CLICK_LINES.length];
    clickIdxRef.current += 1;
    triggerHappy(line, HAPPY_DURATION_MS);
  }, [triggerHappy]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    lastInteractionRef.current = Date.now();
    if (nightSleepTimerRef.current) {
      window.clearTimeout(nightSleepTimerRef.current);
      nightSleepTimerRef.current = null;
    }

    dragStartRef.current = {
      pointerId: e.pointerId,
      clientX: e.clientX,
      clientY: e.clientY,
      originX: posRef.current.x,
      originY: posRef.current.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.clientX;
    const dy = e.clientY - drag.clientY;

    if (!drag.moved && Math.hypot(dx, dy) < PET_DRAG_THRESHOLD_PX) {
      return;
    }

    if (!drag.moved) {
      drag.moved = true;
      draggingRef.current = true;
      setIsDragging(true);
      wanderRef.current.target = null;
      if (happyTimerRef.current) {
        window.clearTimeout(happyTimerRef.current);
        happyTimerRef.current = null;
      }
      updatePetState("move");
    }

    const nextPos = clampPetPosition(
      {
        x: drag.originX + dx,
        y: drag.originY + dy,
      },
      boundsRef.current,
      petSizeRef.current
    );

    if (Math.abs(nextPos.x - posRef.current.x) > 1) {
      setFacing(nextPos.x >= posRef.current.x ? "right" : "left");
    }
    updatePosition(nextPos);
  };

  const finishPointer = (
    e: React.PointerEvent<HTMLButtonElement>,
    cancelled: boolean
  ) => {
    const drag = dragStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    dragStartRef.current = null;
    lastInteractionRef.current = Date.now();

    if (drag.moved) {
      draggingRef.current = false;
      setIsDragging(false);
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 0);
      updatePetState("idle");
      wanderRef.current.nextDecisionAt = performance.now() + 4_500;
      const saved = petPositionToRatio(
        posRef.current,
        boundsRef.current,
        petSizeRef.current
      );
      ratioRef.current = saved;
      try {
        window.localStorage.setItem(PET_POS_STORAGE_KEY, JSON.stringify(saved));
      } catch {
        // Ignore storage errors (private mode / quota).
      }
    } else if (!cancelled) {
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 0);
      handlePetInteract();
    }
  };

  const handleClick = () => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    handlePetInteract();
  };

  if (!visible || !ready) {
    return null;
  }

  const petSize = bounds.width <= 720 ? 36 : 48;
  const bubbleAlign = getBubbleAlign(position, bounds, petSize);
  const bubbleBelow = position.y < 104;
  const stateLabel =
    petState === "happy"
      ? "开心欢呼中"
      : petState === "sleep"
      ? "正在打盹"
      : petState === "move"
      ? "正在漂浮巡逻"
      : "待机中";

  return (
    <div className="lc-pet-layer" aria-live="polite">
      <div
        className={`lc-pet-anchor ${isDragging ? "lc-pet-dragging" : ""}`}
        style={{
          transform: `translate3d(${Math.round(position.x)}px, ${Math.round(position.y)}px, 0)`,
          width: `${petSize}px`,
          height: `${petSize}px`,
        }}
      >
        {bubbleText && (
          <div
            className={`lc-pet-bubble lc-pet-bubble-${bubbleAlign} ${
              bubbleBelow ? "lc-pet-bubble-below" : ""
            }`}
            role="status"
          >
            {bubbleText}
          </div>
        )}

        <button
          type="button"
          className={`lc-pet-btn lc-pet-state-${petState} ${
            reduceMotion ? "lc-pet-reduced" : ""
          }`}
          data-pet-state={petState}
          aria-label={`像素小河马桌宠（${stateLabel}）：点击互动，拖动可移动位置`}
          title="点我互动 · 拖我巡逻"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishPointer(e, false)}
          onPointerCancel={(e) => finishPointer(e, true)}
          onClick={handleClick}
        >
          <span className="lc-pet-shadow" aria-hidden="true" />
          <PixelSprite
            className={`lc-pet-sprite ${
              facing === "left" && petState === "move" ? "lc-pet-flip" : ""
            }`}
            rows={PET_SPRITES[petState]}
            palette={PET_PALETTE}
            aria-hidden
            data-sprite-id={`pet-${petState}`}
            style={{ width: `${petSize}px`, height: `${petSize}px` }}
          />
        </button>
      </div>
    </div>
  );
}
