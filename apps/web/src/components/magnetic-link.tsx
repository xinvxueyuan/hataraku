"use client";

import type { PointerEvent, ReactNode } from "react";

const reset = (element: HTMLAnchorElement) => {
  element.style.setProperty("--magnet-x", "0px");
  element.style.setProperty("--magnet-y", "0px");
};

const track = (event: PointerEvent<HTMLAnchorElement>) => {
  if (
    event.pointerType !== "mouse" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return;
  }

  const rect = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - (rect.left + rect.width / 2)) * 0.12;
  const y = (event.clientY - (rect.top + rect.height / 2)) * 0.2;

  event.currentTarget.style.setProperty("--magnet-x", `${x.toFixed(2)}px`);
  event.currentTarget.style.setProperty("--magnet-y", `${y.toFixed(2)}px`);
};

/** A link that leans toward a fine pointer; touch and reduced-motion leave it still. */
export const MagneticLink = ({
  children,
  className,
  href,
}: {
  children: ReactNode;
  className?: string;
  href: string;
}) => (
  <a
    className={`magnetic-link ${className ?? ""}`.trim()}
    href={href}
    onBlur={(event) => {
      reset(event.currentTarget);
    }}
    onPointerCancel={(event) => {
      reset(event.currentTarget);
    }}
    onPointerLeave={(event) => {
      reset(event.currentTarget);
    }}
    onPointerMove={track}
  >
    {children}
  </a>
);
