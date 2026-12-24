"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { ReactNode, SyntheticEvent } from "react";

import { cn } from "@hataraku/ui/lib/utils";

import { fitDisclosurePanel } from "./disclosure-position.ts";
import { focusRingWithoutRadius } from "./focus-ring.ts";

interface DisclosureProps {
  align: "left" | "right";
  children: ReactNode;
  className?: string;
  panelClassName?: string;
  resetKey?: string | number;
  summary: ReactNode;
  summaryClassName?: string;
}

const summaryBase = cn(
  focusRingWithoutRadius,
  "cursor-pointer list-none rounded-lg [&::-webkit-details-marker]:hidden"
);

const panelBase =
  "disclosure-panel bg-popover text-popover-foreground border-border shadow-surface absolute top-full z-30 mt-2 overflow-y-auto overscroll-contain rounded-xl border";

const CloseDisclosureContext = createContext<(() => void) | null>(null);

export const useDisclosureClose = (): (() => void) => {
  const close = useContext(CloseDisclosureContext);

  if (close === null) {
    throw new TypeError("useDisclosureClose must be used inside Disclosure.");
  }

  return close;
};

/**
 * One native `<details>` disclosure with the closing paths the element does not provide:
 *
 * - a `pointerdown` outside the element (not `click`: a drag that starts inside and ends outside
 *   should not be read as a dismissal),
 * - Escape, which also returns focus to the summary,
 * - a link activation inside the panel, through the close callback exposed by context,
 * - a route change, through `resetKey`, which remounts the element so the next page starts closed.
 *
 * While open, scroll and resize listeners keep the panel inside the viewport below its trigger.
 */
const DisclosureSurface = ({
  align,
  children,
  className,
  panelClassName,
  summary,
  summaryClassName,
}: Omit<DisclosureProps, "resetKey">) => {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const frameRef = useRef<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLElement>(null);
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
        summaryRef.current?.focus();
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

  useEffect(() => {
    let cleanup: (() => void) | undefined;

    if (open) {
      const panel = panelRef.current;
      const summaryElement = summaryRef.current;

      if (panel !== null && summaryElement !== null) {
        const syncPanel = () => {
          panel.style.removeProperty("max-height");
          panel.style.removeProperty("top");
          panel.style.removeProperty("bottom");
          panel.style.removeProperty("margin-top");
          panel.style.removeProperty("margin-bottom");

          const computed = Number(
            getComputedStyle(panel).maxHeight.replace(/px$/u, "")
          );

          const summaryRect = summaryElement.getBoundingClientRect();

          const placement = fitDisclosurePanel(
            summaryRect.top,
            summaryRect.bottom,
            window.innerHeight
          );

          const maxHeight = Number.isFinite(computed)
            ? Math.min(computed, placement.maxHeight)
            : placement.maxHeight;

          if (placement.side === "above") {
            panel.style.top = "auto";
            panel.style.bottom = "100%";
            panel.style.marginTop = "0px";
            panel.style.marginBottom = "0.5rem";
          }

          panel.style.maxHeight = `${maxHeight}px`;
        };

        const schedule = () => {
          if (frameRef.current !== null) {
            return;
          }

          frameRef.current = window.requestAnimationFrame(() => {
            frameRef.current = null;
            syncPanel();
          });
        };

        schedule();
        window.addEventListener("resize", schedule, { passive: true });
        window.addEventListener("scroll", schedule, { passive: true });

        cleanup = () => {
          if (frameRef.current !== null) {
            window.cancelAnimationFrame(frameRef.current);
            frameRef.current = null;
          }

          window.removeEventListener("resize", schedule);
          window.removeEventListener("scroll", schedule);
          panel.style.removeProperty("max-height");
          panel.style.removeProperty("top");
          panel.style.removeProperty("bottom");
          panel.style.removeProperty("margin-top");
          panel.style.removeProperty("margin-bottom");
        };
      }
    }

    return cleanup;
  }, [open]);

  return (
    <details
      className={cn("relative", className)}
      data-slot="disclosure"
      onToggle={onToggle}
      ref={detailsRef}
    >
      <summary
        className={cn(summaryBase, summaryClassName)}
        data-slot="disclosure-trigger"
        ref={summaryRef}
      >
        {summary}
      </summary>
      <div
        className={cn(
          panelBase,
          align === "left" ? "left-0" : "right-0",
          panelClassName
        )}
        data-slot="disclosure-panel"
        ref={panelRef}
      >
        <CloseDisclosureContext.Provider value={close}>
          {children}
        </CloseDisclosureContext.Provider>
      </div>
    </details>
  );
};

export const Disclosure = ({ resetKey, ...props }: DisclosureProps) => (
  <DisclosureSurface key={resetKey} {...props} />
);
