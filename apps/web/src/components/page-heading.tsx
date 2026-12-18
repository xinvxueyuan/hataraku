import type { ReactNode } from "react";

export const PageHeading = ({
  aside,
  description,
  title,
}: {
  aside?: ReactNode;
  description: string;
  title: string;
}) => (
  <header className="border-border grid gap-5 border-b pb-7 md:grid-cols-[minmax(0,1fr)_minmax(15rem,0.6fr)] md:items-end">
    <h1 className="ba-section-title font-heading text-foreground text-4xl leading-none font-bold tracking-tight sm:text-5xl">
      {title}
    </h1>
    <div className="flex min-w-0 flex-col gap-3 md:items-end md:text-right">
      <p className="text-muted-foreground max-w-measure leading-relaxed">
        {description}
      </p>
      {aside}
    </div>
  </header>
);

export const PageHeadingSkeleton = () => (
  <div className="border-border grid gap-5 border-b pb-7 md:grid-cols-[minmax(0,1fr)_minmax(15rem,0.6fr)] md:items-end">
    <div className="bg-muted h-9 w-40 max-w-full rounded-lg motion-safe:animate-pulse sm:h-12" />
    <div className="flex flex-col gap-2 md:items-end">
      <div className="bg-muted/60 h-4 w-full max-w-sm rounded-lg motion-safe:animate-pulse" />
      <div className="bg-muted/60 h-4 w-3/5 max-w-xs rounded-lg motion-safe:animate-pulse" />
    </div>
  </div>
);
