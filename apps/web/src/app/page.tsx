import type { Metadata } from "next";

import { ModuleTile } from "@hataraku/components/module-tile";

import { homeMetadata } from "#src/components/page-metadata.ts";
import { PortalHero } from "#src/components/portal-hero.tsx";
import { loadSiteProfile } from "#src/components/site-content.ts";
import { SiteLink } from "#src/components/site-link.tsx";
import { loadPortal } from "#src/server/portal.ts";

export const generateMetadata = async (): Promise<Metadata> =>
  await homeMetadata();

const OTHER_LINKS = [
  { description: "按月份翻文章", href: "/blog/archive", label: "归档" },
  { description: "按主题找文章", href: "/blog/taxonomy", label: "分类" },
] as const;

const HomePage = async () => {
  const [profile, portal] = await Promise.all([
    loadSiteProfile(),
    loadPortal(),
  ]);

  const { modules, recentWriting } = portal;

  // The modules already drop a section with nothing in it; these two are views over the writing
  // that exists, so they stay regardless of how many other modules are populated.
  const links = [
    ...modules.map(({ count, countUnit, href, label, latest }) => ({
      description: latest?.title ?? `浏览全部${label}`,
      href,
      label,
      meta: `${count} ${countUnit}`,
    })),
    ...OTHER_LINKS.map((link) => ({ ...link, meta: undefined })),
  ];

  return (
    <section className="flex flex-col gap-12 sm:gap-16" data-slot="portal">
      <PortalHero
        modules={modules}
        profile={profile}
        recentWriting={recentWriting}
      />
      <nav
        aria-labelledby="modules-heading"
        className="motion-reveal flex flex-col gap-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            className="ba-section-title font-heading text-foreground text-2xl font-bold tracking-tight"
            id="modules-heading"
          >
            内容索引
          </h2>
          <p className="text-muted-foreground text-sm">
            从最近一次记录进入，再沿目录继续阅读。
          </p>
        </div>
        <ul className="grid gap-3 md:grid-cols-2">
          {links.map(({ href, label, description, meta }) => (
            <li className="motion-lift min-w-0" key={href}>
              <ModuleTile
                description={description}
                href={href}
                label={label}
                linkComponent={SiteLink}
                meta={meta}
              />
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
};

export default HomePage;
