import { ChevronRight } from "@hataraku/ui/icons";

import { focusRing } from "./focus-ring.ts";

export interface ModuleTileProps {
  description: string;
  href: string;
  label: string;
  meta?: string;
}

export const ModuleTile = ({
  description,
  href,
  label,
  meta,
}: ModuleTileProps) => (
  <a
    className={`${focusRing} group flex min-h-20 items-start gap-4 border-t py-4`}
    data-slot="module-tile"
    href={href}
  >
    <span className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
      <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-heading group-hover:text-primary text-xl font-semibold tracking-tight">
          {label}
        </span>
        {meta === undefined ? null : (
          <span className="text-muted-foreground text-xs tabular-nums">
            {meta}
          </span>
        )}
      </span>
      <span className="text-muted-foreground line-clamp-2 text-sm">
        {description}
      </span>
    </span>
    <ChevronRight
      aria-hidden="true"
      className="text-muted-foreground mt-1 size-4 shrink-0 transition-transform motion-safe:group-hover:translate-x-0.5 motion-reduce:translate-x-0 motion-reduce:transition-none"
    />
  </a>
);
