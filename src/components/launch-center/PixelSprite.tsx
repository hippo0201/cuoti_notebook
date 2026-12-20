"use client";

import React, { useEffect, useRef } from "react";
import { getSpriteSize, renderSpriteToCanvas } from "@/lib/launch-center/sprites";

interface PixelSpriteProps {
  rows: readonly string[];
  palette: Record<string, string>;
  className?: string;
  style?: React.CSSProperties;
  "aria-hidden"?: boolean;
  "aria-label"?: string;
  role?: React.AriaRole;
  "data-sprite-id"?: string;
}

/**
 * Pure character-matrix + color-palette HTML5 Canvas pixel sprite renderer.
 * Zero external image files; scales cleanly with `image-rendering: pixelated`.
 */
export function PixelSprite({
  rows,
  palette,
  className,
  style,
  "aria-hidden": ariaHidden,
  "aria-label": ariaLabel,
  role,
  "data-sprite-id": dataSpriteId,
}: PixelSpriteProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { width, height } = getSpriteSize(rows);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderSpriteToCanvas(canvas, rows, palette);
  }, [rows, palette]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={className}
      style={{
        imageRendering: "pixelated",
        aspectRatio: `${width} / ${height}`,
        ...style,
      }}
      aria-hidden={ariaHidden}
      aria-label={ariaLabel}
      role={role}
      data-sprite-id={dataSpriteId}
    />
  );
}
