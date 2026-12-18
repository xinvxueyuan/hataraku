import { ContentFrame } from "#src/components/content-frame.tsx";
import { PageHeading } from "#src/components/page-heading.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { ToolboxHubCard } from "#src/components/toolbox-hub-card.tsx";
import { collectionPageSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * The toolbox hub: four directories that share a shelf, not a subject.
 *
 * Each card carries its own count so the hub never advertises content a section page contradicts,
 * and a module with nothing in it reads as empty here rather than hiding behind a shared total.
 * The counts come from the same procedures the section pages render, with pageSize 1 because the
 * hub needs the total and no rows.
 */
export const generateMetadata = async () => {
  const metadata = await pageMetadata({
    description: "工具、设备、技能与友链，各自成页。",
    path: "/toolbox",
    title: "工具箱",
  });

  return metadata;
};

const ToolboxPage = async () => {
  const [tools, devices, skills, friends, origin] = await Promise.all([
    serverCall.content.tools.list({ page: 1, pageSize: 1 }),
    serverCall.media.devices.list({ page: 1, pageSize: 1 }),
    serverCall.content.skills.list(),
    serverCall.content.friends.list(),
    siteOrigin(),
  ]);

  const modules = [
    {
      count: tools.total,
      countUnit: "个工具",
      description: "日常在用的软件、终端与编辑器。",
      href: "/toolbox/tools",
      label: "工具",
    },
    {
      count: devices.total,
      countUnit: "台设备",
      description: "手边的机器，连同它们的规格。",
      href: "/toolbox/devices",
      label: "设备",
    },
    {
      count: skills.length,
      countUnit: "项技能",
      description: "按分类整理的技术栈与熟练度。",
      href: "/toolbox/skills",
      label: "技能",
    },
    {
      count: friends.length,
      countUnit: "位朋友",
      description: "常读的站点与写字的人。",
      href: "/toolbox/friends",
      label: "友链",
    },
  ] as const;

  const url = absoluteUrl(origin, "/toolbox");

  const graph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageSchema({
        description: "工具、设备、技能与友链，各自成页。",
        items: modules.map((module) => ({
          name: module.label,
          url: absoluteUrl(origin, module.href),
        })),
        locale: SITE_LOCALE,
        origin,
        title: "工具箱",
        totalItems: modules.length,
        url,
      }),
    ],
  };

  return (
    <div data-slot="toolbox-hub">
      <JsonLd data={graph} />
      <ContentFrame>
        <PageHeading
          description="四份清单，各讲一件事：工具、设备、技能与友链。"
          title="工具箱"
        />

        <ul className="flex flex-col gap-3" data-slot="toolbox-hub-list">
          {modules.map((module) => (
            <li className="min-w-0" key={module.href}>
              <ToolboxHubCard
                count={module.count}
                countUnit={module.countUnit}
                description={module.description}
                href={module.href}
                label={module.label}
              />
            </li>
          ))}
        </ul>
      </ContentFrame>
    </div>
  );
};

export default ToolboxPage;
