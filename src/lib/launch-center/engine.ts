import type { LaunchApp } from "./config";
import {
  drawPixelEllipse,
  drawSprite,
  getSpriteSize,
  KID_PALETTE,
  mulberry32,
  PALETTE,
  SAT_SPRITES,
  SKY_THEMES,
  SPRITES,
  type SkyThemeName,
} from "./sprites";

export type HotspotKind = "house" | "workshop" | "board" | "tower";

export interface HotspotLayout {
  kind: HotspotKind;
  left: number;
  top: number;
  width: number;
  height: number;
  tip: string;
  label: string;
}

export interface SatRenderUpdate {
  id: string;
  width: number;
  transform: string;
  zIndex: number;
}

interface SceneMetrics {
  seaY: number;
  depth: number;
  cx: number;
  hw: number;
  ry: number;
  iy: number;
  base: number;
  house: { x: number; y: number; w: number; h: number };
  workshop: { x: number; y: number; w: number; h: number };
  board: { x: number; y: number; w: number; h: number };
  tower: { x: number; top: number; base: number };
  rocket: { x: number; y: number; w: number; h: number };
  trees: Array<{ x: number; y: number }>;
  boat: { x: number; y: number };
  orbit: {
    cx: number;
    cy: number;
    rx: number;
    ry: number;
    ringStepX: number;
    ringStepY: number;
    tilt: number;
  };
}

export interface OrbitBoundsInput {
  cw: number;
  ch: number;
  W: number;
  seaY: number;
  scale: number;
  cx: number;
  maxSatWidthPx: number;
  ringCount: number;
}

export interface SafeOrbitLayout {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  ringStepX: number;
  ringStepY: number;
  tilt: number;
}

/**
 * Compute orbit center, base radii, and per-ring steps so every orbiting satellite
 * (including outer rings, perspective scale, banking tilt, and label) stays 100%
 * inside [0, cw] without horizontal clipping across mobile (375–500px) and desktop.
 */
export function computeSafeOrbitLayout(input: OrbitBoundsInput): SafeOrbitLayout {
  const { cw, W, seaY, scale, cx, maxSatWidthPx, ringCount } = input;
  const tilt = -0.1;
  const ry = Math.max(18, Math.min(40, Math.round(seaY * 0.2)));
  const ringStepY = 8;
  const maxRing = Math.max(0, ringCount - 1);

  // Account for max perspective scale (1.04x), banking rotation (~±7deg), label width, and edge padding
  const safeHalfPx = Math.max(maxSatWidthPx * 0.56, 44) + 12;
  const centerCssX = cx * scale;
  const availCssX = Math.max(20, Math.min(centerCssX, cw - centerCssX) - safeHalfPx);
  const availWorldX = availCssX / scale;

  const outerRy = ry + maxRing * ringStepY;
  const tiltVerticalLeak = Math.abs(outerRy * Math.sin(tilt));
  const maxOuterRxSq = Math.max(0, availWorldX * availWorldX - tiltVerticalLeak * tiltVerticalLeak);
  const maxOuterRxWorld = Math.max(
    10,
    Math.floor(Math.sqrt(maxOuterRxSq) / Math.cos(tilt))
  );

  const ringStepX =
    maxRing > 0
      ? Math.min(16, Math.max(6, Math.floor(maxOuterRxWorld * 0.18)))
      : 16;

  const desiredBaseRx = Math.round(Math.min(W * 0.4, 170));
  const maxBaseRx = Math.max(10, maxOuterRxWorld - maxRing * ringStepX);
  const rx = Math.min(desiredBaseRx, maxBaseRx);

  const cyRatio = cw < 600 ? 0.56 : 0.5;
  return {
    cx,
    cy: Math.round(seaY * cyRatio),
    rx,
    ry,
    ringStepX,
    ringStepY,
    tilt,
  };
}

interface OrbitSatState {
  app: LaunchApp;
  index: number;
  angle: number;
  period: number;
  eccentricity: number;
  speedFactor: number; // Smooth inertia damping on hover (1 = cruising, 0 = paused)
  hover: boolean;
  naturalWidth: number;
  naturalHeight: number;
  width: number;
  height: number;
  bobPhase: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  c: string;
  grow?: boolean;
}

interface TestSat {
  ring: number;
  angle: number;
  born: number;
  no: number;
}

interface LaunchSequence {
  ring: number;
  angle: number;
  no: number;
  t0: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export interface LaunchCenterEngineOptions {
  canvas: HTMLCanvasElement;
  orbitApps: LaunchApp[];
  buildingCount: number;
  initialTheme: SkyThemeName;
  reduceMotion: boolean;
  onHotspotsChange: (hotspots: HotspotLayout[]) => void;
  onSatUpdates: (updates: SatRenderUpdate[]) => void;
  onBanner: (text: string, durationMs?: number) => void;
}

const TEST_LIFE_MS = 9000;
const TEST_BLINK_MS = 1600;

export class LaunchCenterEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly bgCanvas: HTMLCanvasElement;
  private readonly bgCtx: CanvasRenderingContext2D;
  private readonly buildingCount: number;
  private readonly reduceMotion: boolean;
  private readonly onHotspotsChange: (hotspots: HotspotLayout[]) => void;
  private readonly onSatUpdates: (updates: SatRenderUpdate[]) => void;
  private readonly onBanner: (text: string, durationMs?: number) => void;

  private themeName: SkyThemeName;
  private scale = 4;
  private cw = 0;
  private ch = 0;
  private W = 0;
  private H = 0;
  private layout: SceneMetrics | null = null;

  private stars: Array<{ x: number; y: number; ph: number; sp: number; big: boolean }> = [];
  private waves: Array<{ x: number; y: number; w: number; ph: number }> = [];
  private clouds: Array<{ x: number; y: number; s: number; sp: number }> = [];
  private particles: Particle[] = [];
  private testSats: TestSat[] = [];
  private testCount = 0;
  private launch: LaunchSequence | null = null;
  private rocketBackAt = 0;
  private walker = { x: null as number | null, dir: 1, wait: 0 };

  private sats: OrbitSatState[];
  private rafId = 0;
  private lastNow = 0;
  private destroyed = false;

  constructor(options: LaunchCenterEngineOptions) {
    this.canvas = options.canvas;
    const ctx = options.canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not initialize 2D context for LaunchCenterEngine");
    }
    this.ctx = ctx;

    this.bgCanvas = document.createElement("canvas");
    const bgCtx = this.bgCanvas.getContext("2d");
    if (!bgCtx) {
      throw new Error("Could not initialize offscreen 2D context");
    }
    this.bgCtx = bgCtx;

    this.buildingCount = options.buildingCount;
    this.themeName = options.initialTheme;
    this.reduceMotion = options.reduceMotion;
    this.onHotspotsChange = options.onHotspotsChange;
    this.onSatUpdates = options.onSatUpdates;
    this.onBanner = options.onBanner;

    this.sats = options.orbitApps.map((app, index) => {
      const { width: gridW, height: gridH } = getSpriteSize(SAT_SPRITES[app.sprite]);
      return {
        app,
        index,
        angle: -Math.PI * 0.75 + index * 2.2,
        period: 64 + index * 16,
        eccentricity: 0.24 + (index % 2) * 0.06,
        speedFactor: 1,
        hover: false,
        naturalWidth: gridW,
        naturalHeight: gridH,
        width: gridW * 3,
        height: gridH * 3,
        bobPhase: index * 1.9,
      };
    });
  }

  start(containerWidth: number, containerHeight: number): void {
    this.resize(containerWidth, containerHeight);
    this.lastNow = performance.now();
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  destroy(): void {
    this.destroyed = true;
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  setTheme(theme: SkyThemeName): void {
    if (this.themeName === theme) return;
    this.themeName = theme;
    if (this.layout) {
      this.drawStaticBackground();
    }
  }

  setSatHover(appId: string, hovering: boolean): void {
    const target = this.sats.find((s) => s.app.id === appId);
    if (target) {
      target.hover = hovering;
    }
  }

  setSatNaturalSize(appId: string, naturalWidth: number, naturalHeight: number): void {
    const target = this.sats.find((s) => s.app.id === appId);
    if (!target || naturalWidth <= 0 || naturalHeight <= 0) return;
    target.naturalWidth = naturalWidth;
    target.naturalHeight = naturalHeight;
    this.updateSatSizes();
    this.updateOrbitBounds();
    this.emitSatPositions();
  }

  private updateOrbitBounds(): void {
    if (!this.layout || this.cw <= 0 || this.ch <= 0) return;
    const maxSatWidthPx = this.sats.reduce((max, s) => Math.max(max, s.width), 72);
    this.layout.orbit = computeSafeOrbitLayout({
      cw: this.cw,
      ch: this.ch,
      W: this.W,
      seaY: this.layout.seaY,
      scale: this.scale,
      cx: this.layout.cx,
      maxSatWidthPx,
      ringCount: this.sats.length,
    });
  }

  resize(cw: number, ch: number): void {
    if (cw <= 0 || ch <= 0) return;

    this.cw = cw;
    this.ch = ch;
    this.scale = Math.max(2, Math.min(6, Math.round(Math.min(ch / 165, cw / 180))));
    this.W = Math.ceil(cw / this.scale);
    this.H = Math.ceil(ch / this.scale);

    const depth = Math.max(44, Math.min(90, Math.round(this.H * 0.28)));
    const seaY = this.H - depth;
    const cx = Math.round(this.W / 2);
    const islandW = Math.min(Math.round(this.W * 0.9), 300);
    const hw = Math.round(islandW / 2);
    const ry = Math.max(12, Math.min(20, Math.round(depth * 0.36)));
    const iy = seaY + Math.round(ry * 1.1) + 2;
    const base = iy - Math.round(ry * 0.35);

    const house = { x: Math.round(cx - hw * 0.62 - 11), y: base - 14, w: 22, h: 14 };
    const workshop = { x: Math.round(cx - hw * 0.1 - 15), y: base - 13, w: 30, h: 13 };
    const board = { x: Math.round(cx + hw * 0.22 - 7), y: base - 12, w: 14, h: 12 };
    const towerX = Math.round(cx + hw * 0.56);
    const tower = { x: towerX, top: base - 42, base };
    const rocket = { x: towerX - 12, y: base - 2 - 14, w: 9, h: 14 };
    const trees = [-0.88, -0.36, 0.06, 0.86].map((f, n) => ({
      x: Math.round(cx + hw * f - 4),
      y: base - 10 - (n % 2),
    }));

    let boatX = cx + hw + 6;
    if (boatX + 16 > this.W) boatX = cx - hw - 22;
    const boat = { x: Math.max(2, boatX), y: seaY + Math.round(depth * 0.18) };

    this.updateSatSizes();
    const maxSatWidthPx = this.sats.reduce((max, s) => Math.max(max, s.width), 72);
    const orbit = computeSafeOrbitLayout({
      cw,
      ch,
      W: this.W,
      seaY,
      scale: this.scale,
      cx,
      maxSatWidthPx,
      ringCount: this.sats.length,
    });

    this.layout = {
      seaY,
      depth,
      cx,
      hw,
      ry,
      iy,
      base,
      house,
      workshop,
      board,
      tower,
      rocket,
      trees,
      boat,
      orbit,
    };

    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.canvas.style.width = `${this.W * this.scale}px`;
    this.canvas.style.height = `${this.H * this.scale}px`;

    const rng = mulberry32(this.W * 1000 + this.H);
    this.stars = Array.from({ length: Math.round((this.W * seaY) / 260) }, () => ({
      x: Math.floor(rng() * this.W),
      y: Math.floor(rng() * (seaY - 8)),
      ph: rng() * Math.PI * 2,
      sp: 0.6 + rng() * 1.8,
      big: rng() < 0.12,
    }));
    this.waves = Array.from({ length: Math.round((this.W * depth) / 140) }, () => ({
      x: Math.floor(rng() * this.W),
      y: seaY + 3 + Math.floor(rng() * (depth - 4)),
      w: 2 + Math.floor(rng() * 4),
      ph: rng() * Math.PI * 2,
    }));
    this.clouds = Array.from({ length: 4 }, (_, n) => ({
      x: rng() * this.W,
      y: 10 + Math.floor(rng() * seaY * 0.35) + n * 4,
      s: 0.6 + rng() * 0.8,
      sp: 1 + rng() * 2,
    }));

    this.drawStaticBackground();
    this.updateSatSizes();
    this.emitHotspots();
    this.emitSatPositions();
  }

  launchTest(): void {
    if (this.launch || !this.layout) return;
    this.testCount += 1;
    const ring = -1.2 + Math.random() * 2.6;
    const angle = -0.9 + Math.random() * 1.0;
    const to = this.orbitPoint(ring, angle);

    if (this.reduceMotion) {
      this.testSats.push({ ring, angle, born: performance.now(), no: this.testCount });
      this.onBanner(`🛰 试验卫星 ${this.testCount} 号入轨！`, 2200);
      return;
    }

    this.launch = {
      ring,
      angle,
      no: this.testCount,
      t0: performance.now(),
      from: { x: this.layout.rocket.x, y: this.layout.rocket.y },
      to: { x: to.x - 4, y: to.y - 7 },
    };
    this.onBanner(`🚀 试验卫星 ${this.testCount} 号 · 发射！`);
  }

  private emitHotspots(): void {
    const L = this.layout;
    if (!L) return;
    const pad = 2;
    const makeBox = (
      kind: HotspotKind,
      r: { x: number; y: number; w: number; h: number },
      tip: string,
      label: string
    ): HotspotLayout => ({
      kind,
      left: (r.x - pad) * this.scale,
      top: (r.y - pad) * this.scale,
      width: (r.w + pad * 2) * this.scale,
      height: (r.h + pad * 2) * this.scale,
      tip,
      label,
    });

    this.onHotspotsChange([
      makeBox(
        "house",
        { x: L.house.x, y: L.house.y - 3, w: L.house.w, h: L.house.h + 3 },
        "我的小屋",
        "我的小屋：关于我"
      ),
      makeBox(
        "workshop",
        { x: L.workshop.x, y: L.workshop.y - 12, w: L.workshop.w, h: L.workshop.h + 12 },
        this.buildingCount ? `工坊 · 正在造 ${this.buildingCount} 个` : "工坊",
        "工坊：正在造的 App"
      ),
      makeBox(
        "board",
        { x: L.board.x, y: L.board.y, w: L.board.w, h: L.board.h },
        "发射记录板",
        "发射记录板：查看全部发射记录"
      ),
      makeBox(
        "tower",
        {
          x: L.rocket.x - 3,
          y: L.tower.top - 3,
          w: L.tower.x - L.rocket.x + 12,
          h: L.tower.base - L.tower.top + 3,
        },
        "发射塔 · 点我发射试验卫星",
        "发射塔：发射一颗试验卫星"
      ),
    ]);
  }

  private updateSatSizes(): void {
    // Integer pixel multiplier so character-matrix satellites stay razor sharp:
    // scale=2..3 (mobile) -> 2x (~72-76px wide); scale=4..6 (desktop) -> 3x (~108-114px wide)
    const pixelMult = this.scale >= 4 ? 3 : 2;
    for (const s of this.sats) {
      s.width = s.naturalWidth * pixelMult;
      s.height = s.naturalHeight * pixelMult;
    }
  }

  private orbitOf(ringIndex: number) {
    const o = this.layout!.orbit;
    return {
      cx: o.cx,
      cy: o.cy,
      rx: o.rx + ringIndex * o.ringStepX,
      ry: o.ry + ringIndex * o.ringStepY,
      tilt: o.tilt,
    };
  }

  private orbitPoint(ringIndex: number, angle: number) {
    const o = this.orbitOf(ringIndex);
    const ex = o.rx * Math.cos(angle);
    const ey = o.ry * Math.sin(angle);
    return {
      x: o.cx + ex * Math.cos(o.tilt) - ey * Math.sin(o.tilt),
      y: o.cy + ex * Math.sin(o.tilt) + ey * Math.cos(o.tilt),
    };
  }

  private emitSatPositions(t = 0): void {
    if (!this.layout) return;
    const updates: SatRenderUpdate[] = this.sats.map((s) => {
      const p = this.orbitPoint(s.index, s.angle);
      const pNext = this.orbitPoint(s.index, s.angle + 0.04);

      // Continuous 3D orbital depth (0 = far apogee, 1 = near perigee) -> smooth perspective scale
      const depth = (Math.sin(s.angle) + 1) * 0.5;
      const sc = Number((0.82 + 0.22 * depth).toFixed(3));

      // Gentle physical banking along instantaneous velocity vector + subtle zero-G libration
      const vx = pNext.x - p.x;
      const vy = pNext.y - p.y;
      const rawBank = Math.atan2(vy, Math.abs(vx) + 0.8) * (180 / Math.PI);
      const bankDeg = Math.max(-7, Math.min(7, rawBank * 0.22)) + (this.reduceMotion ? 0 : Math.sin(t * 1.3 + s.bobPhase) * 1.6);
      const microBobPx = this.reduceMotion ? 0 : Math.sin(t * 1.8 + s.bobPhase) * 2.2;

      const tx = Math.round(p.x * this.scale - s.width / 2);
      const ty = Math.round(p.y * this.scale - s.height / 2 + microBobPx);
      return {
        id: s.app.id,
        width: s.width,
        transform: `translate(${tx}px, ${ty}px) scale(${sc}) rotate(${bankDeg.toFixed(2)}deg)`,
        zIndex: depth >= 0.5 ? 3 : 2,
      };
    });
    this.onSatUpdates(updates);
  }

  private drawStaticBackground(): void {
    const L = this.layout;
    if (!L) return;

    this.bgCanvas.width = this.W;
    this.bgCanvas.height = this.H;
    const c = this.bgCtx;
    const T = SKY_THEMES[this.themeName];
    const pal = { ...PALETTE, y: T.window };

    // Sky: stepped pixel bands + dithering transition
    const n = T.sky.length;
    const band = L.seaY / n;
    for (let i = 0; i < n; i += 1) {
      c.fillStyle = T.sky[i];
      c.fillRect(0, Math.floor(i * band), this.W, Math.ceil(band) + 1);
    }
    for (let i = 1; i < n; i += 1) {
      const yb = Math.floor(i * band);
      c.fillStyle = T.sky[i];
      for (let x = 0; x < this.W; x += 4) c.fillRect(x, yb - 4, 1, 1);
      for (let x = 0; x < this.W; x += 4) c.fillRect(x + 2, yb - 3, 1, 1);
      for (let x = 0; x < this.W; x += 2) c.fillRect(x, yb - 2, 1, 1);
      for (let x = 0; x < this.W; x += 2) c.fillRect(x + 1, yb - 1, 1, 1);
      c.fillStyle = T.sky[i - 1];
      for (let x = 0; x < this.W; x += 2) c.fillRect(x, yb, 1, 1);
      for (let x = 0; x < this.W; x += 2) c.fillRect(x + 1, yb + 1, 1, 1);
      for (let x = 0; x < this.W; x += 4) c.fillRect(x, yb + 2, 1, 1);
      for (let x = 0; x < this.W; x += 4) c.fillRect(x + 2, yb + 3, 1, 1);
    }

    // Moon / Sun
    const mx = Math.round(this.W * 0.84);
    const my = Math.round(L.seaY * 0.2) + 4;
    if (this.themeName === "night") {
      drawPixelEllipse(c, mx, my, 7, 7, "#F4F1DE");
      drawPixelEllipse(c, mx + 3, my - 2, 6, 6, T.sky[0]);
    } else {
      drawPixelEllipse(c, mx, my, 10, 10, "rgba(255,214,10,0.35)");
      drawPixelEllipse(c, mx, my, 7, 7, "#FFD60A");
      drawPixelEllipse(c, mx - 2, my - 2, 3, 3, "#FFF3B0");
    }

    // Sea
    c.fillStyle = T.sea;
    c.fillRect(0, L.seaY, this.W, L.depth);
    c.fillStyle = T.seaHi;
    c.fillRect(0, L.seaY, this.W, 1);
    const deepY = L.seaY + Math.round(L.depth * 0.7);
    c.fillStyle = T.seaDeep;
    c.fillRect(0, deepY, this.W, this.H - deepY);
    for (let x = 0; x < this.W; x += 2) c.fillRect(x, deepY - 1, 1, 1);

    // Island
    drawPixelEllipse(c, L.cx, L.iy + 1, L.hw + 7, L.ry + 4, T.shallow);
    drawPixelEllipse(c, L.cx, L.iy + 2, L.hw, L.ry, PALETTE.S);
    drawPixelEllipse(c, L.cx, L.iy, L.hw, L.ry, PALETTE.s);
    drawPixelEllipse(c, L.cx, L.iy - 2, L.hw - 7, L.ry - 4, PALETTE.G);
    drawPixelEllipse(c, L.cx, L.iy - 3, L.hw - 7, L.ry - 5, PALETTE.g);

    const rng = mulberry32(7);
    c.fillStyle = PALETTE.G;
    for (let k = 0; k < L.hw / 2; k += 1) {
      const a = rng() * Math.PI * 2;
      const r = rng();
      c.fillRect(
        Math.round(L.cx + Math.cos(a) * r * (L.hw - 12)),
        Math.round(L.iy - 3 + Math.sin(a) * r * (L.ry - 7)),
        1,
        1
      );
    }

    // Trees behind buildings
    for (const t of L.trees) {
      drawSprite(c, SPRITES.tree, t.x, t.y, pal);
    }

    // House + chimney
    drawSprite(c, SPRITES.house, L.house.x, L.house.y, pal);
    c.fillStyle = PALETTE.k;
    c.fillRect(L.house.x + 15, L.house.y - 2, 4, 5);
    c.fillStyle = PALETTE.D;
    c.fillRect(L.house.x + 16, L.house.y - 1, 2, 3);

    // Workshop + yellow crane
    const ws = L.workshop;
    drawSprite(c, SPRITES.workshop, ws.x, ws.y, pal);
    c.fillStyle = PALETTE.O;
    const mastX = ws.x + 24;
    c.fillRect(mastX, ws.y - 11, 2, 11);
    c.fillRect(mastX - 14, ws.y - 11, 18, 2);
    c.fillStyle = PALETTE.k;
    for (let i = 0; i < 18; i += 3) c.fillRect(mastX - 14 + i, ws.y - 10, 1, 1);
    c.fillRect(mastX - 12, ws.y - 9, 1, 4);
    c.fillRect(mastX - 13, ws.y - 5, 3, 1);
    c.fillRect(mastX - 13, ws.y - 4, 1, 1);

    // Idea board
    drawSprite(c, SPRITES.board, L.board.x, L.board.y, pal);

    // Launch tower + gantry + pad
    const tw = L.tower;
    const tx = tw.x;
    c.fillStyle = PALETTE.k;
    c.fillRect(tx, tw.top, 1, tw.base - tw.top);
    c.fillRect(tx + 6, tw.top, 1, tw.base - tw.top);
    for (let y = tw.top; y < tw.base; y += 6) {
      for (let j = 0; j < 6; j += 1) {
        c.fillStyle = (y / 6) % 2 ? PALETTE.x : PALETTE.w;
        c.fillRect(tx + 1 + j * (5 / 6), y + j, 1, 1);
        c.fillRect(tx + 5 - j * (5 / 6), y + j, 1, 1);
      }
      c.fillStyle = PALETTE.k;
      c.fillRect(tx, y, 7, 1);
    }
    c.fillStyle = PALETTE.D;
    c.fillRect(tx - 2, tw.top - 2, 11, 2);
    c.fillRect(L.rocket.x + 8, tw.base - 24, tx - (L.rocket.x + 8), 2);
    c.fillRect(L.rocket.x + 8, tw.base - 11, tx - (L.rocket.x + 8), 1);

    c.fillStyle = PALETTE.k;
    c.fillRect(L.rocket.x - 5, tw.base - 2, tx - L.rocket.x + 14, 1);
    c.fillStyle = PALETTE.D;
    c.fillRect(L.rocket.x - 5, tw.base - 1, tx - L.rocket.x + 14, 2);
    c.fillStyle = PALETTE.O;
    for (let x = L.rocket.x - 5; x < tx + 9; x += 4) c.fillRect(x, tw.base - 1, 2, 1);
  }

  private burst(x: number, y: number, n: number, colors: string[]): void {
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * Math.PI * 2;
      const v = 14 + Math.random() * 10;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.7,
        max: 0.7,
        c: colors[k % colors.length],
      });
    }
  }

  private puff(x: number, y: number, vx: number, vy: number, life: number): void {
    this.particles.push({
      x,
      y,
      vx,
      vy,
      life,
      max: life,
      c: Math.random() < 0.7 ? "#E6E9F0" : "#AEB4C2",
      grow: true,
    });
  }

  private drawFlame(x: number, y: number, t: number): void {
    const f = Math.floor(t * 20) % 2;
    this.ctx.fillStyle = PALETTE.O;
    this.ctx.fillRect(x, y, 3, 2 + f);
    this.ctx.fillStyle = PALETTE.o;
    this.ctx.fillRect(x + 1, y + 1, 1, 3 + f);
  }

  private drawCloud(x: number, y: number, s: number): void {
    const w = Math.round(18 * s);
    const h = Math.round(5 * s);
    this.ctx.fillStyle = "rgba(255,255,255,0.92)";
    this.ctx.fillRect(x, y + 2, w, h);
    this.ctx.fillRect(x + Math.round(w * 0.2), y, Math.round(w * 0.45), h);
    this.ctx.fillRect(x + Math.round(w * 0.5), y - 1, Math.round(w * 0.3), h);
    this.ctx.fillStyle = "rgba(200,225,240,0.9)";
    this.ctx.fillRect(x, y + 1 + h, w, 1);
  }

  private drawWalker(t: number, dt: number): void {
    const L = this.layout!;
    const minX = L.house.x + 8;
    const maxX = L.rocket.x - 7;
    if (this.walker.x === null || this.walker.x < minX - 2 || this.walker.x > maxX + 2) {
      this.walker.x = L.workshop.x + 12;
    }

    let moving = false;
    if (!this.reduceMotion) {
      if (this.walker.wait > 0) {
        this.walker.wait -= dt;
      } else {
        this.walker.x += this.walker.dir * 7 * dt;
        moving = true;
        if (this.walker.x >= maxX) {
          this.walker.x = maxX;
          this.walker.dir = -1;
          this.walker.wait = 2.5;
        }
        if (this.walker.x <= minX) {
          this.walker.x = minX;
          this.walker.dir = 1;
          this.walker.wait = 2.5;
        }
      }
    }

    let rows: readonly string[] =
      moving && Math.floor(t * 6) % 2 ? SPRITES.kidB : SPRITES.kidA;
    if (this.walker.dir < 0) {
      rows = rows.map((r) => r.split("").reverse().join(""));
    }
    const stepY = moving && Math.floor(t * 6) % 2 ? -1 : 0;
    drawSprite(this.ctx, rows, Math.round(this.walker.x), L.base - 10 + stepY, KID_PALETTE);
  }

  private finishLaunch(now: number): void {
    if (!this.launch) return;
    const { ring, angle, no, to } = this.launch;
    this.burst(to.x + 4, to.y + 7, 26, [PALETTE.O, PALETTE.w]);
    this.testSats.push({ ring, angle, born: now, no });
    this.onBanner(`🛰 试验卫星 ${no} 号入轨！`, 2200);
    this.launch = null;
    this.rocketBackAt = now + 1500;
  }

  private drawTestSats(now: number, dt: number): void {
    for (let k = this.testSats.length - 1; k >= 0; k -= 1) {
      const ts = this.testSats[k];
      if (!this.reduceMotion) {
        const keplerBoost = Math.pow(1 + 0.24 * Math.sin(ts.angle), 2);
        ts.angle += (dt / 28) * Math.PI * 2 * keplerBoost;
      }
      const p = this.orbitPoint(ts.ring, ts.angle);
      const age = now - ts.born;
      if (age > TEST_LIFE_MS) {
        this.burst(p.x, p.y, 12, [PALETTE.w, PALETTE.c]);
        this.testSats.splice(k, 1);
        continue;
      }
      if (age > TEST_LIFE_MS - TEST_BLINK_MS && Math.floor(age / 120) % 2) continue;
      drawSprite(this.ctx, SPRITES.testSat, Math.round(p.x) - 6, Math.round(p.y) - 3, PALETTE);
    }
  }

  private readonly tick = (now: number): void => {
    if (this.destroyed) return;
    const L = this.layout;
    if (!L) {
      this.rafId = window.requestAnimationFrame(this.tick);
      return;
    }

    const dt = Math.min(0.05, (now - this.lastNow) / 1000);
    this.lastNow = now;
    const t = now / 1000;
    const T = SKY_THEMES[this.themeName];

    this.ctx.clearRect(0, 0, this.W, this.H);
    this.ctx.drawImage(this.bgCanvas, 0, 0);

    // Night stars or daytime clouds
    if (this.themeName === "night") {
      for (const st of this.stars) {
        const v = this.reduceMotion ? 1 : Math.sin(t * st.sp + st.ph);
        if (v < -0.4) continue;
        this.ctx.fillStyle = v > 0.6 ? PALETTE.w : "rgba(234,242,255,0.55)";
        this.ctx.fillRect(st.x, st.y, 1, 1);
        if (st.big && v > 0.5) {
          this.ctx.fillStyle = "rgba(234,242,255,0.5)";
          this.ctx.fillRect(st.x - 1, st.y, 1, 1);
          this.ctx.fillRect(st.x + 1, st.y, 1, 1);
          this.ctx.fillRect(st.x, st.y - 1, 1, 1);
          this.ctx.fillRect(st.x, st.y + 1, 1, 1);
        }
      }
    } else {
      for (const cl of this.clouds) {
        if (!this.reduceMotion) cl.x += cl.sp * dt;
        if (cl.x > this.W + 30) cl.x = -30;
        this.drawCloud(Math.round(cl.x), cl.y, cl.s);
      }
    }

    // Sea waves
    this.ctx.fillStyle = T.seaHi;
    for (const wv of this.waves) {
      const off = this.reduceMotion ? 0 : Math.round(Math.sin(t * 0.8 + wv.ph) * 2);
      if (
        wv.y > L.iy - L.ry - 2 &&
        wv.y < L.iy + L.ry + 6 &&
        Math.abs(wv.x - L.cx) < L.hw + 10
      ) {
        continue;
      }
      this.ctx.fillRect(wv.x + off, wv.y, wv.w, 1);
    }

    // Bobbing pixel boat
    const bob = this.reduceMotion ? 0 : Math.round(Math.sin(t * 1.6));
    drawSprite(this.ctx, SPRITES.boat, L.boat.x, L.boat.y + bob, PALETTE);

    // Walking pixel kid
    this.drawWalker(t, dt);

    // Blinking tower red beacon
    if (Math.floor(t * 1.2) % 2 === 0 || this.reduceMotion) {
      this.ctx.fillStyle = PALETTE.x;
      this.ctx.fillRect(L.tower.x + 3, L.tower.top - 4, 2, 2);
    }

    // Temporary test satellites
    this.drawTestSats(now, dt);

    // Rocket launch or standby on launchpad
    if (this.launch) {
      const e = (now - this.launch.t0) / 1000;
      const { from, to } = this.launch;
      let rx = from.x;
      let ry = from.y;
      if (e < 0.9) {
        rx += Math.random() < 0.5 ? 0 : Math.random() < 0.5 ? -1 : 1;
        if (Math.random() < 0.8) {
          this.puff(
            from.x + 4 + (Math.random() - 0.5) * 8,
            L.tower.base - 1,
            (Math.random() - 0.5) * 30,
            -Math.random() * 6,
            0.9
          );
        }
      } else {
        const p = Math.min(1, (e - 0.9) / 2.6);
        const q = p * p;
        const cx1 = from.x;
        const cy1 = to.y + (from.y - to.y) * 0.35;
        rx = (1 - q) * (1 - q) * from.x + 2 * (1 - q) * q * cx1 + q * q * to.x;
        ry = (1 - q) * (1 - q) * from.y + 2 * (1 - q) * q * cy1 + q * q * to.y;
        this.puff(rx + 4, ry + 15, (Math.random() - 0.5) * 6, 4 + Math.random() * 4, 1.2);
        if (p >= 1) this.finishLaunch(now);
      }
      if (this.launch) {
        drawSprite(this.ctx, SPRITES.rocket, Math.round(rx), Math.round(ry), PALETTE);
        if (e >= 0.6) this.drawFlame(Math.round(rx) + 3, Math.round(ry) + 14, t);
      }
    } else if (now > this.rocketBackAt) {
      drawSprite(this.ctx, SPRITES.rocket, L.rocket.x, L.rocket.y, PALETTE);
    }

    // Smoke & spark particles
    for (let k = this.particles.length - 1; k >= 0; k -= 1) {
      const pt = this.particles[k];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(k, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      const a = pt.life / pt.max;
      this.ctx.globalAlpha = Math.min(1, a * 1.4);
      this.ctx.fillStyle = pt.c;
      const sz = pt.grow ? Math.ceil((1 - a) * 3) + 1 : 1;
      this.ctx.fillRect(Math.round(pt.x), Math.round(pt.y), sz, sz);
    }
    this.ctx.globalAlpha = 1;

    // Advance orbiting satellites using Keplerian angular speed (faster near perigee, slower near apogee) + smooth hover inertia
    for (const s of this.sats) {
      const targetSpeed = s.hover || this.reduceMotion ? 0 : 1;
      const blend = Math.min(1, dt * 6);
      s.speedFactor += (targetSpeed - s.speedFactor) * blend;

      if (s.speedFactor > 0.002) {
        // Kepler's 2nd law approximation: angular speed proportional to (1 + e*sin(theta))^2
        // sin(theta) = +1 at lower/near perigee (faster), -1 at upper/far apogee (slower)
        const keplerBoost = Math.pow(1 + s.eccentricity * Math.sin(s.angle), 2);
        const baseOmega = (Math.PI * 2) / s.period;
        s.angle += baseOmega * keplerBoost * s.speedFactor * dt;

        // Occasional subtle pixel thruster spark near perigee acceleration
        if (Math.sin(s.angle) > 0.35 && Math.random() < 0.08 * s.speedFactor) {
          const p = this.orbitPoint(s.index, s.angle);
          this.particles.push({
            x: p.x + (Math.random() - 0.5) * 2,
            y: p.y + 5,
            vx: (Math.random() - 0.5) * 4,
            vy: 3 + Math.random() * 4,
            life: 0.45,
            max: 0.45,
            c: Math.random() < 0.5 ? PALETTE.O : PALETTE.o,
          });
        }
      }
    }
    this.emitSatPositions(t);

    this.rafId = window.requestAnimationFrame(this.tick);
  };
}
