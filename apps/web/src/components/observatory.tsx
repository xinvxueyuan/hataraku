"use client";

import { useState } from "react";
import type { KeyboardEvent } from "react";

const VIEWS = ["星图", "轨迹", "坐标"] as const;

const Plot = ({ view }: { view: number }) => (
  <svg
    aria-hidden="true"
    className="observatory-plot block w-full"
    viewBox="0 0 480 300"
  >
    <g fill="none" stroke="currentColor" strokeWidth="1">
      <circle cx="240" cy="150" r="112" opacity=".35" />
      <circle cx="240" cy="150" r="76" opacity=".25" />
      <path d="M24 150H456 M240 12V288" opacity=".35" />
      {view === 0 ? (
        <g transform="rotate(-24 240 150)">
          <ellipse cx="240" cy="150" rx="176" ry="52" />
          <ellipse cx="240" cy="150" rx="147" ry="35" opacity=".55" />
          <circle cx="388" cy="121" r="5" fill="currentColor" />
        </g>
      ) : null}
      {view === 1 ? (
        <g>
          <path
            d="M48 215 C110 28 176 30 240 150 S364 272 432 80"
            strokeWidth="2"
          />
          <path
            d="M48 180 C130 265 198 260 240 150 S355 38 432 118"
            opacity=".6"
          />
          <circle cx="342" cy="224" r="5" fill="currentColor" />
        </g>
      ) : null}
      {view === 2 ? (
        <g>
          <path d="M130 150H350 M240 40V260 M160 70L320 230 M160 230L320 70" />
          <rect x="166" y="76" width="148" height="148" opacity=".55" />
          <circle cx="240" cy="150" r="6" fill="currentColor" />
        </g>
      ) : null}
    </g>
    <g fill="currentColor" opacity=".75">
      <circle cx="80" cy="58" r="2" />
      <circle cx="117" cy="237" r="2" />
      <circle cx="365" cy="54" r="2" />
      <circle cx="414" cy="229" r="2" />
      <circle cx="240" cy="150" r="3" />
    </g>
  </svg>
);

export const Observatory = () => {
  const [view, setView] = useState(0);

  const move = (direction: number) => {
    setView((current) => (current + direction + VIEWS.length) % VIEWS.length);
  };

  const handleKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      move(event.key === "ArrowRight" ? 1 : -1);
    }
  };

  return (
    <section
      aria-label="夜间观测台"
      aria-roledescription="轮播"
      className="observatory-panel min-w-0 overflow-hidden rounded-2xl"
    >
      <div className="flex items-center justify-between px-5 pt-5">
        <span className="font-mono text-xs tracking-widest">
          JIUXIAN / OBSERVATORY
        </span>
        <span aria-hidden="true" className="observatory-signal" />
      </div>
      <Plot view={view} />
      <div className="flex items-center justify-between gap-2 px-5 pb-5">
        <button
          aria-label="上一观测视图"
          className="observatory-control"
          onClick={() => {
            move(-1);
          }}
          onKeyDown={handleKey}
          type="button"
        >
          ←
        </button>
        <span aria-live="polite" className="font-mono text-xs">
          {String(view + 1).padStart(2, "0")} / {VIEWS[view]}
        </span>
        <button
          aria-label="下一观测视图"
          className="observatory-control"
          onClick={() => {
            move(1);
          }}
          onKeyDown={handleKey}
          type="button"
        >
          →
        </button>
      </div>
    </section>
  );
};
