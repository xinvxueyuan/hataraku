"use client";

import { usePathname } from "next/navigation";

import {
  Disclosure,
  useDisclosureClose,
} from "@hataraku/components/disclosure";
import { TableOfContents } from "@hataraku/components/table-of-contents";
import type { TocHeading } from "@hataraku/components/table-of-contents";
import { ChevronDown } from "@hataraku/ui/icons";

const MobileTocPanel = ({ headings }: { headings: readonly TocHeading[] }) => {
  const close = useDisclosureClose();

  return (
    <TableOfContents
      headings={headings}
      label="本页目录（移动）"
      onNavigate={close}
      showTitle={false}
    />
  );
};

/**
 * The article's table of contents.
 *
 * Desktop keeps a sticky rail; narrow screens get the shared `Disclosure`: outside pointerdown,
 * Escape (focus returns to the summary), a route change and activating a heading all close it. The
 * list itself is the shared component — the same one the docs pages use.
 */
const TocDrawer = ({
  headings,
  resetKey,
}: {
  headings: readonly TocHeading[];
  resetKey: string;
}) => (
  <Disclosure
    align="left"
    panelClassName="max-h-[calc(100dvh-var(--toc-panel-top,7.25rem)-1rem)] w-64 max-w-full p-3 wrap-anywhere"
    resetKey={resetKey}
    summary={
      <>
        本页目录
        <ChevronDown aria-hidden="true" className="size-3.5" />
      </>
    }
    summaryClassName="inline-flex min-h-11 items-center gap-2 border border-border bg-card px-3 py-1.5 text-sm text-foreground shadow-ba-control"
  >
    <MobileTocPanel headings={headings} />
  </Disclosure>
);

/**
 * Narrow-screen entry; reset by path so a new article starts closed.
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
      <TocDrawer headings={headings} resetKey={pathname} />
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
