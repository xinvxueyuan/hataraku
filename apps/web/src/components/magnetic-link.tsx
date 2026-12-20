"use client";

import { useEffect, useRef } from "react";
import type { PointerEvent, ReactNode } from "react";

import { SiteLink } from "#src/components/site-link.tsx";

const PULL = 0.12;

const isFinePointer = (type: string) => type === "mouse" || type === "pen";

/**
 * A link that leans toward a fine pointer. The rectangle is cached on entry so the pull stays
 * stable while the link itself moves, and a media-query listener clears it when reduced motion
 * is turned on mid-gesture. Touch pointers do not participate.
 */
export const MagneticLink = ({
  children,
  className,
  href,
}: {
  children: ReactNode;
  className?: string;
  href: string;
}) => {
  const anchor = useRef<HTMLAnchorElement>(null);
  const rect = useRef<DOMRect | null>(null);
  const activePointer = useRef<number | null>(null);

  const clear = (element: HTMLAnchorElement) => {
    element.style.setProperty("--magnet-x", "0px");
    element.style.setProperty("--magnet-y", "0px");
    rect.current = null;
    activePointer.current = null;
  };

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");

    const onChange = () => {
      const element = anchor.current;

      if (query.matches && element !== null) {
        element.style.setProperty("--magnet-x", "0px");
        element.style.setProperty("--magnet-y", "0px");
        rect.current = null;
        activePointer.current = null;
      }
    };

    query.addEventListener("change", onChange);

    return () => {
      query.removeEventListener("change", onChange);
    };
  }, []);

  const enter = (event: PointerEvent<HTMLAnchorElement>) => {
    if (!isFinePointer(event.pointerType)) {
      return;
    }

    rect.current = event.currentTarget.getBoundingClientRect();
  };

  const move = (event: PointerEvent<HTMLAnchorElement>) => {
    if (!isFinePointer(event.pointerType)) {
      return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      clear(event.currentTarget);

      return;
    }

    if (
      activePointer.current !== null &&
      activePointer.current !== event.pointerId
    ) {
      return;
    }

    activePointer.current = event.pointerId;

    const box = rect.current ?? event.currentTarget.getBoundingClientRect();
    rect.current = box;
    const x = (event.clientX - (box.left + box.width / 2)) * PULL;
    const y = (event.clientY - (box.top + box.height / 2)) * PULL;

    event.currentTarget.style.setProperty("--magnet-x", `${x.toFixed(2)}px`);
    event.currentTarget.style.setProperty("--magnet-y", `${y.toFixed(2)}px`);
  };

  const leave = (event: PointerEvent<HTMLAnchorElement>) => {
    if (
      activePointer.current !== null &&
      activePointer.current !== event.pointerId
    ) {
      return;
    }

    clear(event.currentTarget);
  };

  return (
    <SiteLink
      className={`magnetic-link ${className ?? ""}`.trim()}
      href={href}
      onBlur={(event) => {
        clear(event.currentTarget);
      }}
      onPointerCancel={leave}
      onPointerEnter={enter}
      onPointerLeave={leave}
      onPointerMove={move}
      ref={anchor}
    >
      {children}
    </SiteLink>
  );
};
