"use client";

import { usePathname } from "next/navigation";

import { TableOfContents } from "@hataraku/components/table-of-contents";
import type { TocHeading } from "@hataraku/components/table-of-contents";
import { useDisclosure } from "@hataraku/components/use-disclosure";
import { ChevronDown } from "@hataraku/ui/icons";

/**
 * The article's table of contents.
 *
 * Desktop keeps a sticky rail; narrow screens get a disclosure that reuses the shared behaviour:
 * outside pointerdown, Escape (focus returns to the summary), a route change (keyed on the path)
 * and activating a heading all close it. The list itself is the shared component — the same one
 * the docs pages use.
 */
const TocDrawer = ({
  headings,
  panelClassName,
}: {
  headings: readonly TocHeading[];
  panelClassName: string;
}) => {
  const { close, detailsRef, onToggle } = useDisclosure();

  return (
    <details className="relative" onToggle={onToggle} ref={detailsRef}>
      <summary className="border-border bg-background text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md border px-3 py-1.5 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        本页目录
        <ChevronDown aria-hidden="true" className="size-3.5" />
      </summary>
      <div
        className={`disclosure-panel bg-popover absolute top-full left-0 z-30 mt-2 w-64 max-w-full overflow-y-auto overscroll-contain rounded-lg border p-3 wrap-anywhere shadow-lg ${panelClassName}`}
      >
        <TableOfContents
          headings={headings}
          label="本页目录（移动）"
          onNavigate={close}
          showTitle={false}
        />
      </div>
    </details>
  );
};

/**
 * Narrow-screen entry; keyed by path so a new article starts closed.
 *
 * The disclosure itself pins under the header so readers deep in an article can still open the
 * directory. Its wrapper stretches to the column width, which is what anchors the dropdown's
 * `max-w-full` width. Callers with another sticky bar above it pass a matching `className`.
 */
export const ArticleTocMobile = ({
  className = "sticky top-16 z-10 lg:hidden",
  headings,
  panelClassName = "max-h-[calc(100dvh-8.25rem)]",
}: {
  className?: string;
  headings: readonly TocHeading[];
  panelClassName?: string;
}) => {
  const pathname = usePathname();

  return (
    <div className={`${className} print:hidden`}>
      <TocDrawer
        headings={headings}
        key={pathname}
        panelClassName={panelClassName}
      />
    </div>
  );
};

/**
 * Desktop sticky rail.
 *
 * The page aligns its columns to the start, so this rail must stretch itself to the article's
 * height; otherwise the inner sticky element has no travel and scrolls away with the text.
 */
export const ArticleToc = ({
  headings,
}: {
  headings: readonly TocHeading[];
}) => (
  <div className="hidden w-56 shrink-0 lg:block lg:self-stretch print:hidden">
    <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain pr-1">
      <TableOfContents headings={headings} />
    </div>
  </div>
);
