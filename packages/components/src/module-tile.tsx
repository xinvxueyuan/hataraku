import { ChevronRight } from "@hataraku/ui/icons";

import { focusRing } from "./focus-ring.ts";

export interface ModuleTileProps {
  description: string;
  href: string;
  label: string;
}

export const ModuleTile = ({ description, href, label }: ModuleTileProps) => (
  <a
    className={`${focusRing} hover:bg-accent flex h-full items-center justify-between gap-2 rounded-xl border p-4 transition-colors sm:p-5`}
    data-slot="module-tile"
    href={href}
  >
    <span className="flex min-w-0 flex-col gap-1 wrap-anywhere">
      <span className="font-medium">{label}</span>
      <span className="text-muted-foreground line-clamp-2 text-sm tabular-nums">
        {description}
      </span>
    </span>
    <ChevronRight
      aria-hidden="true"
      className="text-muted-foreground size-4 shrink-0"
    />
  </a>
);
