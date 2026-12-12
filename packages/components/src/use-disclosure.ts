"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SyntheticEvent } from "react";

/**
 * One source of truth for a disclosure's closing paths.
 *
 * The native `<details>` owns its open state and handles click, Enter and Space. This hook adds the
 * closing paths the element does not provide:
 *
 * - a `pointerdown` outside the element (not `click`: a drag that starts inside and ends outside
 *   should not be read as a dismissal),
 * - Escape, which also returns focus to the summary,
 * - a link activation inside the panel (via `close`, for a same-route destination),
 * - a route change, which the owning component handles by keying the disclosure on the current
 *   route so its state starts closed on the next page.
 *
 * The document listeners exist only while the panel is open and are removed symmetrically.
 */
interface Disclosure {
  close: () => void;
  detailsRef: React.RefObject<HTMLDetailsElement | null>;
  onToggle: (event: SyntheticEvent<HTMLDetailsElement>) => void;
}

export const useDisclosure = (): Disclosure => {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);

  const close = useCallback(() => {
    if (detailsRef.current !== null) {
      detailsRef.current.open = false;
    }

    setOpen(false);
  }, []);

  useEffect(() => {
    let cleanup: (() => void) | undefined;

    if (open) {
      const onPointerDown = (event: PointerEvent) => {
        const details = detailsRef.current;

        if (details === null) {
          return;
        }

        if (event.target instanceof Node && details.contains(event.target)) {
          return;
        }

        close();
      };

      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== "Escape") {
          return;
        }

        close();
        detailsRef.current?.querySelector<HTMLElement>("summary")?.focus();
      };

      document.addEventListener("pointerdown", onPointerDown);
      document.addEventListener("keydown", onKeyDown);

      cleanup = () => {
        document.removeEventListener("pointerdown", onPointerDown);
        document.removeEventListener("keydown", onKeyDown);
      };
    }

    return cleanup;
  }, [close, open]);

  const onToggle = useCallback((event: SyntheticEvent<HTMLDetailsElement>) => {
    const next = event.currentTarget.open;
    setOpen(next);

    if (next) {
      event.currentTarget.querySelector<HTMLElement>("a[href]")?.focus();
    }
  }, []);

  return { close, detailsRef, onToggle };
};
