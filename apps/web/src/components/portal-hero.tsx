import { focusRing } from "@hataraku/components/focus-ring";

import { SearchForm } from "#src/components/search-form.tsx";
import type { SiteProfile } from "#src/components/site-content.ts";
import { describeSite } from "#src/components/site-content.ts";
import type { PortalModule } from "#src/server/portal.ts";

const Feature = ({
  label,
  latest,
  href,
}: {
  label: string;
  latest: PortalModule["latest"];
  href: string;
}) => (
  <a
    className={`${focusRing} group block min-w-0 rounded-sm`}
    href={latest?.href ?? href}
  >
    <span className="text-muted-foreground flex flex-wrap items-baseline gap-x-3 text-sm">
      {label}
      {latest?.date === null || latest?.date === undefined ? null : (
        <time className="tabular-nums">{latest.date}</time>
      )}
    </span>
    <span className="font-heading group-hover:text-primary mt-2 block text-2xl leading-snug font-semibold tracking-tight wrap-anywhere">
      {latest?.title ?? `进入${label}`}
    </span>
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
    <section
      className="grid gap-10 border-b pb-10 wrap-anywhere lg:grid-cols-[minmax(0,1.35fr)_minmax(17rem,0.65fr)] lg:gap-14 lg:pb-14"
      data-slot="portal-hero"
    >
      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
          <h1 className="font-heading text-6xl leading-none font-semibold tracking-tight sm:text-7xl">
            {name}
          </h1>
          {nameEn.length > 0 ? (
            <span className="text-muted-foreground pb-1 text-sm font-medium">
              {nameEn}
            </span>
          ) : null}
        </div>
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="text-xl leading-relaxed text-balance sm:text-2xl">
            {tagline}
          </p>
          <p className="text-muted-foreground leading-relaxed">{description}</p>
        </div>
        <div className="max-w-xl">
          <SearchForm query="" />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-6 lg:border-l lg:pl-8">
        {badge.length > 0 || intro.length > 0 ? (
          <div className="flex flex-col gap-1">
            {badge.length > 0 ? (
              <p className="font-heading text-lg font-semibold">{badge}</p>
            ) : null}
            {intro.length > 0 ? (
              <p className="text-muted-foreground text-sm leading-relaxed">
                {intro}
              </p>
            ) : null}
          </div>
        ) : null}
        <div className="flex flex-col gap-7">
          <Feature
            href={writing?.href ?? "/blog"}
            label="最近写作"
            latest={writing?.latest ?? null}
          />
          <Feature
            href={docs?.href ?? "/docs"}
            label="最近文档"
            latest={docs?.latest ?? null}
          />
        </div>
      </div>
    </section>
  );
};
