"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import {
  daysInOrbit,
  formatCnDate,
  formatDotDate,
  padNo,
  STAGE_TEXT,
  type AboutContent,
  type LaunchApp,
} from "@/lib/launch-center/config";
import { SAT_PALETTE, SAT_SPRITES } from "@/lib/launch-center/sprites";
import { PixelSprite } from "./PixelSprite";

export type DialogContentState =
  | { type: "mission"; app: LaunchApp }
  | { type: "about" }
  | { type: "workshop" }
  | { type: "log" }
  | null;

interface LaunchCenterDialogProps {
  state: DialogContentState;
  about: AboutContent;
  apps: LaunchApp[];
  workshopApps: LaunchApp[];
  onSelectApp: (app: LaunchApp) => void;
  onClose: () => void;
}

export function LaunchCenterDialog({
  state,
  about,
  apps,
  workshopApps,
  onSelectApp,
  onClose,
}: LaunchCenterDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (state) {
      if (!dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal();
      }
      dialog.scrollTop = 0;
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
    } else if (dialog.open) {
      dialog.close();
    }
  }, [state]);

  const title =
    state?.type === "mission"
      ? `任务档案 #${padNo(state.app.no)}`
      : state?.type === "about"
      ? "我的小屋"
      : state?.type === "workshop"
      ? "工坊"
      : state?.type === "log"
      ? "发射记录板"
      : "";

  return (
    <dialog
      ref={dialogRef}
      className="lc-dialog"
      aria-labelledby="lc-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
    >
      <div className="lc-dialog-bar">
        <h2 className="lc-dialog-title" id="lc-dialog-title">
          {title}
        </h2>
        <button
          className="lc-dialog-close"
          type="button"
          onClick={onClose}
          aria-label="关闭"
        >
          ×
        </button>
      </div>

      <div className="lc-dialog-body" ref={bodyRef}>
        {state?.type === "mission" && <MissionBody app={state.app} />}

        {state?.type === "about" && (
          <div className="lc-about">
            <p className="lc-mission-name">{about.heading}</p>
            {about.paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
        )}

        {state?.type === "workshop" &&
          (workshopApps.length > 0 ? (
            <ul className="lc-payload">
              {workshopApps.map((app) => (
                <li key={app.id} className="lc-payload-interactive">
                  <button
                    type="button"
                    className="lc-payload-btn"
                    onClick={() => onSelectApp(app)}
                  >
                    <strong>
                      {STAGE_TEXT[app.stage]} · {app.name}
                    </strong>
                    <span>{app.tagline || "先保密。"}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="lc-empty">
              工坊现在空着，下一个 App 还在我脑子里转。
              <br />
              造好了，它会从旁边的发射塔飞上天。
            </p>
          ))}

        {state?.type === "log" && (
          <LaunchBoardBody apps={apps} onSelectApp={onSelectApp} />
        )}
      </div>
    </dialog>
  );
}

function MissionBody({ app }: { app: LaunchApp }) {
  const metaParts: string[] = [app.fullName];
  if (app.launchDate) {
    metaParts.push(`${formatCnDate(app.launchDate)}发射`);
    if (app.stage === "orbit") {
      metaParts.push(`已在轨 ${daysInOrbit(app.launchDate)} 天`);
    }
  }
  const isInternalNextRoute = Boolean(
    app.url && app.url.startsWith("/") && !app.url.endsWith(".html")
  );
  const isLocalStaticHtml = Boolean(
    app.url && app.url.startsWith("/") && app.url.endsWith(".html")
  );

  return (
    <>
      <div className="lc-mission-head">
        <PixelSprite
          className="lc-mission-sprite"
          rows={SAT_SPRITES[app.sprite]}
          palette={SAT_PALETTE}
          role="img"
          aria-label={`${app.name}卫星的像素图`}
          data-sprite-id={app.sprite}
        />
        <div>
          <div className="lc-tag-row">
            <span className={`lc-tag ${app.stage === "orbit" ? "lc-orbit" : ""}`}>
              {STAGE_TEXT[app.stage]}
            </span>
            <span className="lc-tag">#{padNo(app.no)}</span>
            {isLocalStaticHtml && (
              <span className="lc-tag lc-offline">🌲 离线可用</span>
            )}
          </div>
          <p className="lc-mission-name">{app.name}</p>
          <p className="lc-mission-meta">{metaParts.filter(Boolean).join(" · ")}</p>
          <p className="lc-mission-tagline">{app.tagline}</p>
        </div>
      </div>

      <div className="lc-mission-actions">
        {app.url &&
          (isInternalNextRoute ? (
            <Link className="lc-px-btn lc-primary lc-big" href={app.url}>
              🚀 去看看
            </Link>
          ) : isLocalStaticHtml ? (
            <a className="lc-px-btn lc-primary lc-big" href={app.url}>
              🚀 去看看
            </a>
          ) : (
            <a
              className="lc-px-btn lc-primary lc-big"
              href={app.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              🚀 去看看
            </a>
          ))}
        {app.source && (
          <a
            className="lc-link"
            href={app.source}
            target="_blank"
            rel="noopener noreferrer"
          >
            看源代码 ↗
          </a>
        )}
      </div>

      {app.note && <p className="lc-note">{app.note}</p>}

      {app.why && (
        <section className="lc-mission-section">
          <h3>我为什么做它</h3>
          <p className="lc-why">{app.why}</p>
        </section>
      )}

      {app.payload && app.payload.length > 0 && (
        <section className="lc-mission-section">
          <h3>它能干什么</h3>
          <ul className="lc-payload">
            {app.payload.map((item) => (
              <li key={item.label}>
                <strong>
                  {item.icon} {item.label}
                </strong>
                {item.text}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function LaunchBoardBody({
  apps,
  onSelectApp,
}: {
  apps: LaunchApp[];
  onSelectApp: (app: LaunchApp) => void;
}) {
  const visibleApps = apps.filter((a) => a.stage !== "idea");
  const nextNo = (apps.reduce((max, a) => Math.max(max, a.no), 0) || 0) + 1;

  return (
    <div className="lc-board-dialog">
      <p className="lc-board-lead">
        这里记录了小岛发射过的全部卫星，点击任意一条可以打开任务档案。
      </p>
      <ol className="lc-board-list">
        {visibleApps.map((app) => (
          <li key={app.id}>
            <button
              type="button"
              className="lc-board-item"
              onClick={() => onSelectApp(app)}
            >
              <PixelSprite
                className="lc-board-thumb"
                rows={SAT_SPRITES[app.sprite]}
                palette={SAT_PALETTE}
                aria-hidden
                data-sprite-id={app.sprite}
              />
              <span className="lc-board-info">
                <span className="lc-board-head">
                  <span className="lc-board-no">#{padNo(app.no)}</span>
                  <strong>{app.name}</strong>
                  <span className="lc-board-date">
                    {app.launchDate ? formatDotDate(app.launchDate) : "——"}
                  </span>
                </span>
                <small>{app.fullName} · {app.tagline}</small>
              </span>
              <span className="lc-board-meta">
                {app.stage === "orbit" && app.launchDate ? (
                  <>
                    <span>{STAGE_TEXT.orbit}</span>
                    <b>在轨 {daysInOrbit(app.launchDate)} 天</b>
                  </>
                ) : (
                  <span>{STAGE_TEXT[app.stage]}</span>
                )}
              </span>
            </button>
          </li>
        ))}
        <li className="lc-board-item lc-board-future">
          <span className="lc-board-no">#{padNo(nextNo)}</span>
          <span className="lc-board-info">
            <strong>下一颗 · 准备中</strong>
            <small>还没起名字，等我的下一个点子发射升空</small>
          </span>
        </li>
      </ol>
    </div>
  );
}
