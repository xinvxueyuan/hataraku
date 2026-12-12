import type { Metadata } from "next";

import { ModuleTile } from "@hataraku/components/module-tile";

import { PortalHero } from "#src/components/portal-hero.tsx";
import { loadSiteProfile } from "#src/components/site-content.ts";
import { loadPortalModules } from "#src/server/portal.ts";

export const metadata: Metadata = {
  description: "夜行栈：写作、文档、项目与生活碎片的个人融合门户。",
};

const OTHER_LINKS = [
  { description: "短句与碎片", href: "/notes", label: "微言" },
  { description: "版本与变更", href: "/changelog", label: "更新日志" },
  { description: "设备与技能", href: "/toolbox", label: "工具箱" },
  { description: "按月份翻文章", href: "/blog/archive", label: "归档" },
  { description: "按主题找文章", href: "/blog/taxonomy", label: "分类" },
] as const;

const HomePage = async () => {
  const [profile, modules] = await Promise.all([
    loadSiteProfile(),
    loadPortalModules(),
  ]);

  const links = [
    ...modules.map(({ count, countUnit, href, key, label, latest }) => ({
      description:
        key === "writing" || key === "docs" || latest === null
          ? `${count} ${countUnit}`
          : [`${count} ${countUnit}`, latest.date, latest.title]
              .filter((part) => part !== null)
              .join(" · "),
      href,
      label,
    })),
    ...OTHER_LINKS.filter(
      (link) => !modules.some((entry) => entry.href === link.href)
    ),
  ];

  return (
    <div className="flex flex-col gap-8 sm:gap-12" data-slot="portal">
      <PortalHero modules={modules} profile={profile} />
      <nav aria-labelledby="modules-heading" className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold" id="modules-heading">
          内容栏目
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {links.map(({ href, label, description }) => (
            <li className="min-w-0" key={href}>
              <ModuleTile href={href} label={label} description={description} />
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
};

export default HomePage;
