import type { Route } from "next";
import Link from "next/link";

import { ChevronRight } from "@hataraku/ui/icons";

/**
 * One toolbox hub card: which module this is, what it holds, and how many rows it has.
 *
 * A module with nothing in it says so on the card instead of borrowing another module's activity,
 * and the card stays a link: the section page is where its honest empty state lives.
 */
export const ToolboxHubCard = ({
  count,
  countUnit,
  description,
  href,
  label,
}: {
  count: number;
  /** The noun the count counts, e.g. "个工具". */
  countUnit: string;
  description: string;
  href: Route;
  label: string;
}) => (
  <Link
    className="content-row group grid min-h-24 min-w-0 gap-3 p-5 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center sm:gap-6"
    data-slot="toolbox-hub-card"
    href={href}
  >
    <span className="font-heading group-hover:text-ring text-2xl font-bold tracking-tight">
      {label}
    </span>
    <span className="text-muted-foreground max-w-measure text-sm leading-relaxed">
      {description}
    </span>
    <span className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm sm:justify-end">
      <span className="label-chip tabular-nums">{`${count} ${countUnit}`}</span>
      {count === 0 ? (
        <span className="text-muted-foreground">还没有内容</span>
      ) : (
        <span className="group-hover:text-ring font-medium">查看全部</span>
      )}
      <ChevronRight
        aria-hidden="true"
        className="text-muted-foreground size-3.5 transition-transform motion-safe:group-hover:translate-x-0.5 motion-reduce:translate-x-0 motion-reduce:transition-none"
      />
    </span>
  </Link>
);
