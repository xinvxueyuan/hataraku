"use client";

import { useEffect, useState } from "react";

/** One heading in the rendered document, with the id its anchor uses. */
export interface TocHeading {
  depth: number;
  id: string;
  text: string;
}

interface TableOfContentsProps {
  headings: readonly TocHeading[];
  /** Accessible name for the navigation landmark; the caller owns its language. */
  label?: string;
  /** Called when a heading link is activated (a drawer uses it to close itself). */
  onNavigate?: () => void;
  /** Hide the visible title when a surrounding disclosure already labels the list. */
  showTitle?: boolean;
}

interface TocTarget {
  element: HTMLElement;
  id: string;
  threshold: number;
}

const BOTTOM_TOLERANCE_MIN_PX = 2;
const BOTTOM_TOLERANCE_RATIO = 0.01;
const SUBPIXEL_TOLERANCE_PX = 1;

const findHeading = (id: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`#${CSS.escape(id)}`);

const resolveTargets = (headings: readonly TocHeading[]): TocTarget[] =>
  headings.flatMap((heading) => {
    const element = findHeading(heading.id);

    if (element === null) {
      return [];
    }

    const margin = Number(
      getComputedStyle(element).scrollMarginTop.replace(/px$/u, "")
    );

    return [
      {
        element,
        id: heading.id,
        threshold: Number.isFinite(margin) ? margin : 0,
      },
    ];
  });

/**
 * Returns the heading the reader is currently under. Each heading's threshold comes from its own
 * scroll-margin-top, so anchor jumps and scroll highlighting line up at every breakpoint,
 * including the extra sticky controls on narrow screens.
 */
const readActiveHeading = (targets: readonly TocTarget[]): string | null => {
  // Scroll positions can be fractional; these tolerances absorb rounding without moving the
  // active heading early.
  const bottomTolerance = Math.max(
    BOTTOM_TOLERANCE_MIN_PX,
    window.innerHeight * BOTTOM_TOLERANCE_RATIO
  );

  if (
    window.scrollY > 0 &&
    window.scrollY + window.innerHeight >=
      document.documentElement.scrollHeight - bottomTolerance
  ) {
    for (let index = targets.length - 1; index >= 0; index -= 1) {
      const target = targets[index];

      if (target !== undefined && target.element.getClientRects().length > 0) {
        return target.id;
      }
    }

    return null;
  }

  let active: string | null = null;
  let activeTop = Number.NEGATIVE_INFINITY;

  for (const target of targets) {
    if (target.element.getClientRects().length === 0) {
      continue;
    }

    const { top } = target.element.getBoundingClientRect();

    if (top <= target.threshold + SUBPIXEL_TOLERANCE_PX && top > activeTop) {
      active = target.id;
      activeTop = top;
    }
  }

  return active;
};

/**
 * A table of contents for headings already rendered by the caller.
 *
 * The headings carry the ids the page actually emitted, so every href is a real anchor. The active
 * entry follows the viewport on scroll and marks the current location semantically for assistive
 * technology.
 */
export const TableOfContents = ({
  headings,
  label = "本页目录",
  onNavigate,
  showTitle = true,
}: TableOfContentsProps) => {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    let frame = 0;
    let targets = resolveTargets(headings);

    const update = () => {
      frame = 0;
      setActiveId(readActiveHeading(targets));
    };

    const schedule = () => {
      if (frame === 0) {
        frame = window.requestAnimationFrame(update);
      }
    };

    const remeasure = () => {
      targets = resolveTargets(headings);
      schedule();
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", remeasure, { passive: true });
    window.addEventListener("hashchange", schedule);

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", remeasure);
      window.removeEventListener("hashchange", schedule);

      if (frame !== 0) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [headings]);

  if (headings.length === 0) {
    return null;
  }

  return (
    <nav aria-label={label} className="flex flex-col gap-3 text-sm">
      {showTitle ? (
        <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          {label}
        </p>
      ) : null}
      <ul className="border-border flex flex-col gap-1 border-l">
        {headings.map((heading) => {
          const active = activeId === heading.id;

          return (
            <li
              className={heading.depth === 3 ? "pl-6" : "pl-3"}
              key={`${heading.id}-${heading.depth}`}
            >
              <a
                aria-current={active ? "location" : undefined}
                className={`focus-visible:ring-ring focus-visible:ring-offset-background -ml-px border-l transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none ${
                  active
                    ? "border-primary text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground hover:border-current"
                } ${
                  onNavigate === undefined
                    ? "block"
                    : "flex min-h-11 items-center"
                }`}
                href={`#${heading.id}`}
                onClick={onNavigate}
              >
                {heading.text}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
