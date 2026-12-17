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

const findHeading = (id: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`#${CSS.escape(id)}`);

/**
 * Returns the heading the reader is currently under. The threshold comes from the rendered
 * headings' own scroll-margin-top, so anchor jumps and scroll highlighting line up at every
 * breakpoint, including the extra sticky controls on narrow screens.
 */
const readActiveHeading = (headings: readonly TocHeading[]): string | null => {
  let threshold = 112;
  let active: string | null = null;
  let activeTop = Number.NEGATIVE_INFINITY;

  for (const heading of headings) {
    const element = findHeading(heading.id);

    if (element === null) {
      continue;
    }

    const margin = Number(
      getComputedStyle(element).scrollMarginTop.replace(/px$/u, "")
    );

    if (Number.isFinite(margin)) {
      threshold = margin;
      break;
    }
  }

  if (
    window.scrollY > 0 &&
    window.scrollY + window.innerHeight >=
      document.documentElement.scrollHeight - 2
  ) {
    return headings.at(-1)?.id ?? null;
  }

  for (const heading of headings) {
    const element = findHeading(heading.id);

    if (element === null) {
      continue;
    }

    const { top } = element.getBoundingClientRect();

    if (top <= threshold + 1 && top > activeTop) {
      active = heading.id;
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

    const update = () => {
      frame = 0;
      setActiveId(readActiveHeading(headings));
    };

    const schedule = () => {
      if (frame === 0) {
        frame = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("hashchange", schedule);

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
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
