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
const TocDrawer = ({ headings }: { headings: readonly TocHeading[] }) => {
  const { close, detailsRef, onToggle } = useDisclosure();

  return (
    <details className="relative" onToggle={onToggle} ref={detailsRef}>
      <summary className="border-border bg-card text-foreground focus-visible:ring-ring focus-visible:ring-offset-background shadow-ba-control inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border px-3 py-1.5 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        本页目录
        <ChevronDown aria-hidden="true" className="size-3.5" />
      </summary>
      <div className="disclosure-panel bg-popover text-popover-foreground border-border shadow-ba absolute top-full left-0 z-30 mt-2 max-h-[calc(100dvh-var(--toc-panel-top,7.25rem)-1rem)] w-64 max-w-full overflow-y-auto overscroll-contain rounded-xl border p-3 wrap-anywhere">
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
 * `max-w-full` width. `--toc-panel-top` is the panel's top edge below the viewport top: the
 * wrapper's sticky offset plus the 2.75rem summary and its 0.5rem gap, which gives 7.25rem here.
 * Callers with another sticky bar above it override both the pin and `--toc-panel-top`.
 */
export const ArticleTocMobile = ({
  className = "sticky top-16 z-10 lg:hidden [--toc-panel-top:7.25rem]",
  headings,
}: {
  className?: string;
  headings: readonly TocHeading[];
}) => {
  const pathname = usePathname();

  return (
    <div className={`${className} print:hidden`}>
      <TocDrawer headings={headings} key={pathname} />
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
