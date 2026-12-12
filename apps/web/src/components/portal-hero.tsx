import { focusRing } from "@hataraku/components/focus-ring";
import { ChevronRight } from "@hataraku/ui/icons";

import type { SiteProfile } from "#src/components/site-content.ts";
import { describeSite } from "#src/components/site-content.ts";
import type { PortalModule } from "#src/server/portal.ts";

const Cta = ({
  label,
  latest,
  href,
}: {
  label: string;
  latest: PortalModule["latest"];
  href: string;
}) => (
  <a
    className={`${focusRing} group hover:bg-accent flex min-w-0 items-center gap-3 rounded-lg p-4 transition-colors sm:px-6`}
    href={latest?.href ?? href}
  >
    <span className="flex min-w-0 flex-1 flex-col gap-1">
      {latest === null ? null : (
        <span className="text-muted-foreground flex flex-wrap justify-between gap-x-3 text-sm">
          最新{label}
          <span className="tabular-nums">{latest.date}</span>
        </span>
      )}
      <span className="line-clamp-2 font-medium wrap-anywhere group-hover:underline">
        {latest?.title ?? `浏览${label}`}
      </span>
    </span>
    <ChevronRight
      aria-hidden="true"
      className="text-muted-foreground size-4 shrink-0"
    />
  </a>
);

export const PortalHero = ({
  modules,
  profile,
}: {
  modules: readonly PortalModule[];
  profile: SiteProfile | null;
}) => {
  const { name, tagline, description } = describeSite(profile);
  const writing = modules.find((entry) => entry.key === "writing");
  const docs = modules.find((entry) => entry.key === "docs");
  const { badge = "", description: intro = "" } = profile?.hero ?? {};
  const nameEn = profile?.nameEn ?? "";

  return (
    <section className="grid items-center gap-6 wrap-anywhere lg:grid-cols-[3fr_2fr] lg:gap-12">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">
            {name}
          </h1>
          {nameEn.length > 0 ? (
            <span className="text-muted-foreground text-lg">{nameEn}</span>
          ) : null}
        </div>
        <p className="text-lg leading-relaxed text-balance sm:text-xl">
          {tagline}
        </p>
        <p className="text-muted-foreground max-w-xl leading-relaxed">
          {description}
        </p>
      </div>
      <div className="bg-muted/40 min-w-0 divide-y rounded-xl border">
        {badge.length > 0 || intro.length > 0 ? (
          <div className="space-y-1 p-4 text-sm sm:px-6">
            {badge.length > 0 ? <p className="font-medium">{badge}</p> : null}
            {intro.length > 0 ? (
              <p className="text-muted-foreground leading-relaxed">{intro}</p>
            ) : null}
          </div>
        ) : null}
        <Cta
          href={writing?.href ?? "/blog"}
          label="文章"
          latest={writing?.latest ?? null}
        />
        <Cta
          href={docs?.href ?? "/docs"}
          label="文档"
          latest={docs?.latest ?? null}
        />
      </div>
    </section>
  );
};
