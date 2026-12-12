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
  <header className="grid gap-5 border-b pb-7 md:grid-cols-[minmax(0,1fr)_minmax(15rem,0.6fr)] md:items-end">
    <h1 className="font-heading text-5xl leading-none font-semibold tracking-tight">
      {title}
    </h1>
    <div className="flex min-w-0 flex-col gap-3 md:items-end md:text-right">
      <p className="text-muted-foreground max-w-prose leading-relaxed">
        {description}
      </p>
      {aside}
    </div>
  </header>
);

export const PageHeadingSkeleton = () => (
  <div className="grid gap-5 border-b pb-7 md:grid-cols-[minmax(0,1fr)_minmax(15rem,0.6fr)] md:items-end">
    <div className="bg-muted h-12 w-40 max-w-full rounded-md motion-safe:animate-pulse" />
    <div className="flex flex-col gap-2 md:items-end">
      <div className="bg-muted/60 h-4 w-full max-w-sm rounded-md motion-safe:animate-pulse" />
      <div className="bg-muted/60 h-4 w-3/5 max-w-xs rounded-md motion-safe:animate-pulse" />
    </div>
  </div>
);
