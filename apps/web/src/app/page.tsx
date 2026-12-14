import type { Metadata } from "next";

import { ModuleTile } from "@hataraku/components/module-tile";

import { PortalHero } from "#src/components/portal-hero.tsx";
import { loadSiteProfile } from "#src/components/site-content.ts";
import { loadPortal } from "#src/server/portal.ts";

export const metadata: Metadata = {
  description: "夜行栈：写作、文档、项目与生活碎片的个人融合门户。",
};

const OTHER_LINKS = [
  { description: "短句与碎片", href: "/notes", label: "微言" },
  { description: "版本与变更", href: "/changelog", label: "更新日志" },
  { description: "工具、设备、技能与友链", href: "/toolbox", label: "工具箱" },
  { description: "按月份翻文章", href: "/blog/archive", label: "归档" },
  { description: "按主题找文章", href: "/blog/taxonomy", label: "分类" },
] as const;

const HomePage = async () => {
  const [profile, portal] = await Promise.all([
    loadSiteProfile(),
    loadPortal(),
  ]);

  const { modules, recentWriting } = portal;

  const links = [
    ...modules.map(({ count, countUnit, href, label, latest }) => ({
      description: latest?.title ?? `浏览全部${label}`,
      href,
      label,
      meta: `${count} ${countUnit}`,
    })),
    ...OTHER_LINKS.flatMap((link) =>
      modules.some((entry) => entry.href === link.href)
        ? []
        : [{ ...link, meta: undefined }]
    ),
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
            className="font-heading text-2xl font-semibold tracking-tight"
            id="modules-heading"
          >
            内容索引
          </h2>
          <p className="text-muted-foreground text-sm">
            从最近一次记录进入，再沿目录继续阅读。
          </p>
        </div>
        <ul className="grid gap-x-10 md:grid-cols-2">
          {links.map(({ href, label, description, meta }) => (
            <li className="motion-lift min-w-0" key={href}>
              <ModuleTile
                description={description}
                href={href}
                label={label}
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
