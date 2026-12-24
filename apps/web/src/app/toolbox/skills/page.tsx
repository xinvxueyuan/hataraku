import Link from "next/link";

import { focusRing } from "@hataraku/components/focus-ring";

import { pageMetadata } from "#src/components/page-metadata.ts";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { ToolboxSection } from "#src/components/toolbox-section.tsx";
import { skillCategoryLabel } from "#src/lib/content-labels.ts";
import { withEmptySectionRobots } from "#src/lib/empty-section-metadata.ts";
import { collectionPageSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * The skill list, grouped by category.
 *
 * Skills are a flat array in the procedure — long enough to want grouping, short enough that the
 * whole list loads in one read, so the page groups in memory instead of asking for facets.
 */

export const generateMetadata = async () => {
  const metadata = await pageMetadata({
    description: "按分类整理的技术栈与熟练度。",
    path: "/toolbox/skills",
    title: "技能",
  });

  return await withEmptySectionRobots(metadata, async () => {
    const skills = await serverCall.content.skills.list();

    return skills.length;
  });
};

const SKILL_STEPS = [1, 2, 3, 4, 5];

type Skill = Awaited<ReturnType<typeof serverCall.content.skills.list>>[number];

interface CategoryGroup {
  category: string;
  items: Skill[];
}

const groupByCategory = (rows: Skill[]): CategoryGroup[] => {
  const groups = new Map<string, Skill[]>();

  for (const row of rows) {
    const items = groups.get(row.category) ?? [];

    items.push(row);
    groups.set(row.category, items);
  }

  return [...groups.entries()].map(([category, items]) => ({
    category,
    items,
  }));
};

const SkillsPage = async () => {
  const [skills, origin] = await Promise.all([
    serverCall.content.skills.list(),
    siteOrigin(),
  ]);

  const groups = groupByCategory(skills);
  const url = absoluteUrl(origin, "/toolbox/skills");

  const graph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageSchema({
        description: "按分类整理的技术栈与熟练度。",
        items: skills.map((skill) => ({
          name: skill.name,
          url: `${url}#skill-${skill.slug}`,
        })),
        locale: SITE_LOCALE,
        origin,
        title: "技能",
        totalItems: skills.length,
        url,
      }),
    ],
  };

  return (
    <>
      <JsonLd data={graph} />
      <ToolboxSection
        count={`共 ${skills.length} 项技能`}
        description="按分类整理的技术栈与熟练度。"
        empty={
          <p className="text-muted-foreground surface-panel p-6">
            技能清单还没有整理。等它准备好后，会按分类列在这里——先去{" "}
            <Link className={`${focusRing} underline`} href="/blog/archive">
              归档
            </Link>{" "}
            读几篇相关的文章。
          </p>
        }
        hasItems={groups.length > 0}
        title="技能"
      >
        <div className="grid gap-4 sm:grid-cols-2" data-slot="skill-list">
          {groups.map((group) => (
            <section className="surface-panel p-4" key={group.category}>
              <h2 className="font-heading mb-2 text-sm font-bold tracking-tight">
                {skillCategoryLabel(group.category)}
              </h2>
              <ul className="text-muted-foreground flex flex-col gap-1 text-sm">
                {group.items.map((skill) => (
                  <li
                    className="grid scroll-mt-24 gap-1.5"
                    id={`skill-${skill.slug}`}
                    key={skill.id}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span>{skill.name}</span>
                      {skill.levelLabel === null ? null : (
                        <span className="text-xs">{skill.levelLabel}</span>
                      )}
                    </span>
                    {skill.level > 0 ? (
                      <span className="flex items-center gap-1">
                        <span className="sr-only">
                          {skill.name} 熟练度 {skill.level}/100
                        </span>
                        {SKILL_STEPS.map((step) => (
                          <span
                            aria-hidden="true"
                            className={
                              step <= Math.ceil(skill.level / 20)
                                ? "bg-primary h-1.5 w-4 rounded-full"
                                : "bg-muted h-1.5 w-4 rounded-full"
                            }
                            key={step}
                          />
                        ))}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </ToolboxSection>
    </>
  );
};

export default SkillsPage;
