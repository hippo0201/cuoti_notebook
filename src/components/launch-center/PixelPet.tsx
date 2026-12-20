"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BUBBLE_DURATION_MS,
  clampPetPosition,
  DEFAULT_PET_X_RATIO,
  DEFAULT_PET_Y_RATIO,
  getBubbleAlign,
  HAPPY_DURATION_MS,
  LAUNCH_CHEER_DURATION_MS,
  NIGHT_SLEEP_DELAY_MS,
  parseStoredPetPosition,
  PET_CLICK_LINES,
  PET_DRAG_THRESHOLD_PX,
  PET_IDLE_SLEEP_MS,
  PET_LAUNCH_LINES,
  PET_NIGHT_SLEEP_LINE,
  PET_POS_STORAGE_KEY,
  PET_VISIBLE_STORAGE_KEY,
  PET_WAKE_LINE,
  petPositionToRatio,
  pickNextWanderTarget,
  ratioToPetPosition,
  type PetBounds,
  type PetFacing,
  type PetPosition,
  type PetState,
  type StoredPetPosition,
} from "@/lib/launch-center/pet-behavior";
import {
  PET_PALETTE,
  PET_SPRITES,
  type SkyThemeName,
} from "@/lib/launch-center/sprites";
import { PixelSprite } from "./PixelSprite";

export { PET_VISIBLE_STORAGE_KEY };

const DEFAULT_X_RATIO = DEFAULT_PET_X_RATIO;
const DEFAULT_Y_RATIO = DEFAULT_PET_Y_RATIO;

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
