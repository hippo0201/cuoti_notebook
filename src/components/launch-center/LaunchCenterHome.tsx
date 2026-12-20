"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  formatCnDate,
  LAUNCH_CENTER,
  type LaunchApp,
} from "@/lib/launch-center/config";
import {
  LaunchCenterEngine,
  type HotspotKind,
  type HotspotLayout,
  type SatRenderUpdate,
} from "@/lib/launch-center/engine";
import {
  HUD_ICONS,
  HUD_PALETTE,
  SAT_PALETTE,
  SAT_SPRITES,
  type SkyThemeName,
} from "@/lib/launch-center/sprites";
import {
  LaunchCenterDialog,
  type DialogContentState,
} from "./LaunchCenterDialog";
import { PET_VISIBLE_STORAGE_KEY, PixelPet } from "./PixelPet";
import { PixelSprite } from "./PixelSprite";
import "./launch-center.css";

interface LaunchCenterHomeProps {
  username?: string | null;
}

export function LaunchCenterHome({ username = null }: LaunchCenterHomeProps) {
  const sceneRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<LaunchCenterEngine | null>(null);
  const satRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const bannerTimerRef = useRef<number | null>(null);

  const [themeName, setThemeName] = useState<SkyThemeName>("night");
  const [hotspots, setHotspots] = useState<HotspotLayout[]>([]);
  const [bannerText, setBannerText] = useState("");
  const [bannerVisible, setBannerVisible] = useState(false);
  const [dialogState, setDialogState] = useState<DialogContentState>(null);
  const [petVisible, setPetVisible] = useState(true);
  const [petLaunchTrigger, setPetLaunchTrigger] = useState(0);

  const apps = useMemo(
    () => LAUNCH_CENTER.apps.slice().sort((a, b) => a.no - b.no),
    []
  );
  const orbitApps = useMemo(() => apps.filter((a) => a.stage === "orbit"), [apps]);
  const buildingApps = useMemo(() => apps.filter((a) => a.stage === "building"), [apps]);
  const padApps = useMemo(() => apps.filter((a) => a.stage === "pad"), [apps]);
  const workshopApps = useMemo(
    () => [...buildingApps, ...padApps],
    [buildingApps, padApps]
  );

  const showBanner = useCallback((text: string, durationMs?: number) => {
    setBannerText(text);
    setBannerVisible(true);
    if (bannerTimerRef.current) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    if (durationMs) {
      bannerTimerRef.current = window.setTimeout(() => {
        setBannerVisible(false);
      }, durationMs);
    }
  }, []);

  const applySatUpdates = useCallback((updates: SatRenderUpdate[]) => {
    for (const u of updates) {
      const el = satRefs.current[u.id];
      if (!el) continue;
      el.style.width = `${u.width}px`;
      el.style.transform = u.transform;
      el.style.zIndex = String(u.zIndex);
    }
  }, []);

  // Initialize theme from local clock & start Canvas pixel engine
  useEffect(() => {
    const sceneEl = sceneRef.current;
    const canvasEl = canvasRef.current;
    if (!sceneEl || !canvasEl) return;

    const hour = new Date().getHours();
    const initialTheme: SkyThemeName = hour >= 6 && hour < 18 ? "day" : "night";
    setThemeName(initialTheme);

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const engine = new LaunchCenterEngine({
      canvas: canvasEl,
      orbitApps,
      buildingCount: buildingApps.length,
      initialTheme,
      reduceMotion,
      onHotspotsChange: setHotspots,
      onSatUpdates: applySatUpdates,
      onBanner: showBanner,
    });
    engineRef.current = engine;

    const rect = sceneEl.getBoundingClientRect();
    engine.start(rect.width, rect.height);

    const ro = new ResizeObserver(() => {
      const nextRect = sceneEl.getBoundingClientRect();
      engine.resize(nextRect.width, nextRect.height);
    });
    ro.observe(sceneEl);

    return () => {
      ro.disconnect();
      engine.destroy();
      engineRef.current = null;
      if (bannerTimerRef.current) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, [orbitApps, buildingApps.length, applySatUpdates, showBanner]);

  // Sync manual day/night theme switch into engine
  useEffect(() => {
    engineRef.current?.setTheme(themeName);
  }, [themeName]);

  // Restore saved desktop pet visibility after hydration
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PET_VISIBLE_STORAGE_KEY);
      if (saved === "0") {
        setPetVisible(false);
      }
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const handleTogglePet = () => {
    setPetVisible((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(PET_VISIBLE_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage access errors.
      }
      return next;
    });
  };

  const handleHotspotClick = (kind: HotspotKind) => {
    if (kind === "house") {
      setDialogState({ type: "about" });
    } else if (kind === "workshop") {
      setDialogState({ type: "workshop" });
    } else if (kind === "board") {
      setDialogState({ type: "log" });
    } else if (kind === "tower") {
      engineRef.current?.launchTest();
      setPetLaunchTrigger((n) => n + 1);
    }
  };

  const countParts = [`已发射 ${orbitApps.length} 颗卫星`];
  if (buildingApps.length > 0) {
    countParts.push(`工坊里 ${buildingApps.length} 个`);
  }

  const firstOrbitApp = orbitApps[0];
  const footerText =
    firstOrbitApp && firstOrbitApp.launchDate
      ? `这座岛由${LAUNCH_CENTER.owner}建造 · 第一颗卫星发射于 ${formatCnDate(firstOrbitApp.launchDate)}`
      : `这座岛由${LAUNCH_CENTER.owner}建造`;

  return (
    <div
      className={`lc-page ${
        themeName === "day" ? "lc-theme-day" : "lc-theme-night"
      }`}
    >
      <main>
        <section className="lc-scene" ref={sceneRef} aria-label="发射基地全景">
          <canvas className="lc-world" ref={canvasRef} aria-hidden="true" />

          {/* Interactive Island Building Hotspots */}
          <div className="lc-layer">
            {hotspots.map((spot) => (
              <button
                key={spot.kind}
                type="button"
                className="lc-hotspot"
                aria-label={spot.label}
                style={{
                  left: `${spot.left}px`,
                  top: `${spot.top}px`,
                  width: `${spot.width}px`,
                  height: `${spot.height}px`,
                }}
                onClick={() => handleHotspotClick(spot.kind)}
              >
                <span className="lc-hotspot-tip">{spot.tip}</span>
              </button>
            ))}
          </div>

          {/* Orbiting App Satellites */}
          <div className="lc-layer">
            {orbitApps.map((app) => (
              <button
                key={app.id}
                ref={(el) => {
                  satRefs.current[app.id] = el;
                }}
                type="button"
                className="lc-sat"
                aria-label={`卫星 ${app.name}：打开任务档案`}
                onClick={() => setDialogState({ type: "mission", app })}
                onMouseEnter={() => engineRef.current?.setSatHover(app.id, true)}
                onMouseLeave={() => engineRef.current?.setSatHover(app.id, false)}
                onFocus={() => engineRef.current?.setSatHover(app.id, true)}
                onBlur={() => engineRef.current?.setSatHover(app.id, false)}
              >
                <PixelSprite
                  className="lc-sat-sprite"
                  rows={SAT_SPRITES[app.sprite]}
                  palette={SAT_PALETTE}
                  aria-hidden
                  data-sprite-id={app.sprite}
                />
                <span className="lc-sat-label">{app.name}</span>
              </button>
            ))}
          </div>

          {/* Top HUD */}
          <header className="lc-hud">
            <div className="lc-hud-text">
              <h1 className="lc-title">{LAUNCH_CENTER.title}</h1>
              <p className="lc-intro">{LAUNCH_CENTER.intro}</p>
            </div>
            <div className="lc-hud-right">
              {username && (
                <Link
                  className="lc-px-btn lc-user-btn"
                  href="/mistakes"
                  aria-label={`当前登录：${username}，点击进入错题本`}
                >
                  <PixelSprite
                    className="lc-icon-sprite"
                    rows={HUD_ICONS.user}
                    palette={HUD_PALETTE}
                    aria-hidden
                    data-sprite-id="hud-user"
                  />
                  <span className="lc-user-name">{username}</span>
                  <span className="lc-hud-tip">进入错题本</span>
                </Link>
              )}
              <button
                className="lc-px-btn lc-icon-btn lc-sat-count-btn"
                type="button"
                aria-label={`${countParts.join(" · ")}：点击查看发射记录板`}
                onClick={() => setDialogState({ type: "log" })}
              >
                <PixelSprite
                  className="lc-icon-sprite"
                  rows={HUD_ICONS.sat}
                  palette={HUD_PALETTE}
                  aria-hidden
                  data-sprite-id="hud-sat"
                />
                <span className="lc-icon-badge" aria-hidden="true">
                  {orbitApps.length}
                </span>
                <span className="lc-hud-tip">{countParts.join(" · ")}</span>
              </button>
              <button
                className={`lc-px-btn lc-icon-btn lc-pet-toggle ${
                  petVisible ? "lc-pet-on" : "lc-pet-off"
                }`}
                type="button"
                aria-pressed={petVisible}
                aria-label={petVisible ? "隐藏像素小河马桌宠" : "唤出像素小河马桌宠"}
                onClick={handleTogglePet}
              >
                <PixelSprite
                  className="lc-icon-sprite"
                  rows={HUD_ICONS.pet}
                  palette={HUD_PALETTE}
                  aria-hidden
                  data-sprite-id="hud-pet"
                />
                <span className="lc-pet-dot" aria-hidden="true" />
                <span className="lc-hud-tip">
                  {petVisible ? "隐藏桌宠" : "唤出桌宠"}
                </span>
              </button>
              <button
                className="lc-px-btn lc-icon-btn lc-sky-toggle"
                type="button"
                aria-label={themeName === "night" ? "切到白天" : "切到夜里"}
                onClick={() =>
                  setThemeName((prev) => (prev === "night" ? "day" : "night"))
                }
              >
                <PixelSprite
                  className="lc-icon-sprite"
                  rows={themeName === "day" ? HUD_ICONS.moon : HUD_ICONS.sun}
                  palette={HUD_PALETTE}
                  aria-hidden
                  data-sprite-id={themeName === "day" ? "hud-moon" : "hud-sun"}
                />
                <span className="lc-hud-tip lc-hud-tip-right">
                  {themeName === "night" ? "切到白天" : "切到夜里"}
                </span>
              </button>
            </div>
          </header>

          {/* Launch Status Banner */}
          <div
            className={`lc-banner ${bannerVisible ? "lc-show" : ""}`}
            role="status"
            aria-live="polite"
          >
            {bannerText}
          </div>

          {/* Interactive Pixel Baby Hippo Desktop Pet */}
          <PixelPet
            containerRef={sceneRef}
            themeName={themeName}
            launchTrigger={petLaunchTrigger}
            visible={petVisible}
          />

          <footer className="lc-footer">{footerText}</footer>
        </section>
      </main>

      <LaunchCenterDialog
        state={dialogState}
        about={LAUNCH_CENTER.about}
        apps={apps}
        workshopApps={workshopApps}
        onSelectApp={(app) => setDialogState({ type: "mission", app })}
        onClose={() => setDialogState(null)}
      />
    </div>
  );
}
