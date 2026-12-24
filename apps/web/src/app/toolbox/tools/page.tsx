import Link from "next/link";

import { compactLink } from "@hataraku/components/compact-link";
import { focusRing } from "@hataraku/components/focus-ring";
import { Pager } from "@hataraku/components/pager";
import { Badge } from "@hataraku/ui/components/badge";

import { pageMetadata } from "#src/components/page-metadata.ts";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { ToolboxSection } from "#src/components/toolbox-section.tsx";
import { toolCategoryLabel } from "#src/lib/content-labels.ts";
import { withEmptySectionRobots } from "#src/lib/empty-section-metadata.ts";
import { readPage } from "#src/lib/search-params.ts";
import type { SearchParam } from "#src/lib/search-params.ts";
import { collectionPageSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * The tools shelf, paginated because a tool list grows without a natural end.
 *
 * An empty shelf is a real state, not a rendering accident: the section says what it would hold and
 * where to go instead of disappearing from the hub.
 */

export const generateMetadata = async () => {
  const metadata = await pageMetadata({
    description: "日常使用的软件、终端与编辑器。",
    path: "/toolbox/tools",
    title: "工具",
  });

  return await withEmptySectionRobots(metadata, async () => {
    const tools = await serverCall.content.tools.list({ page: 1, pageSize: 1 });

    return tools.total;
  });
};

const PAGE_SIZE = 12;

type Tool = Awaited<
  ReturnType<typeof serverCall.content.tools.list>
>["items"][number];

interface PageProps {
  searchParams: Promise<{ page?: SearchParam }>;
}

const hrefFor = (page: number): string =>
  page <= 1 ? "/toolbox/tools" : `/toolbox/tools?page=${page}`;

const ToolCard = ({ tool }: { tool: Tool }) => (
  <article
    className="surface-panel flex h-full scroll-mt-24 flex-col gap-2 p-4"
    id={`tool-${tool.slug}`}
  >
    <div className="flex flex-wrap items-start justify-between gap-2">
      <h2 className="font-heading font-bold tracking-tight">{tool.name}</h2>
      <Badge variant="outline">{toolCategoryLabel(tool.category)}</Badge>
    </div>
    {tool.description === null ? null : (
      <p className="text-muted-foreground text-sm">{tool.description}</p>
    )}
    <div className="mt-auto flex flex-wrap items-end justify-between gap-2">
      {tool.tags.length === 0 ? null : (
        <ul className="flex flex-wrap gap-1">
          {tool.tags.map((tag) => (
            <li key={tag}>
              <Badge variant="secondary">{tag}</Badge>
            </li>
          ))}
        </ul>
      )}
      {tool.link === null ? null : (
        <a
          className={`${compactLink} text-sm underline underline-offset-4`}
          href={tool.link}
          rel="noopener noreferrer"
          target="_blank"
        >
          打开
        </a>
      )}
    </div>
  </article>
);

const ToolsPage = async ({ searchParams }: PageProps) => {
  const { page: rawPage } = await searchParams;
  const page = readPage(rawPage);

  const [tools, origin] = await Promise.all([
    serverCall.content.tools.list({ page, pageSize: PAGE_SIZE }),
    siteOrigin(),
  ]);

  const url = absoluteUrl(origin, "/toolbox/tools");

  const graph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageSchema({
        description: "日常在用的软件、终端与编辑器。",
        items: tools.items.map((tool) => ({
          name: tool.name,
          url: `${url}#tool-${tool.slug}`,
        })),
        locale: SITE_LOCALE,
        origin,
        title: "工具",
        totalItems: tools.total,
        url,
      }),
    ],
  };

  return (
    <>
      <JsonLd data={graph} />
      <ToolboxSection
        count={`共 ${tools.total} 个工具`}
        description="日常在用的软件、终端与编辑器，按排序权重展示。"
        empty={
          <p className="text-muted-foreground surface-panel p-6">
            还没有收录工具。把常用的软件与命令整理进来后，它们会出现在这里——先去{" "}
            <Link className={`${focusRing} underline`} href="/projects">
              项目
            </Link>{" "}
            看看现在在做什么。
          </p>
        }
        footer={
          <Pager
            currentPage={tools.page}
            hrefFor={hrefFor}
            label="工具分页"
            totalPages={tools.totalPages}
          />
        }
        hasItems={tools.items.length > 0}
        title="工具"
      >
        <ul className="grid gap-4 sm:grid-cols-2" data-slot="tool-list">
          {tools.items.map((tool) => (
            <li key={tool.id}>
              <ToolCard tool={tool} />
            </li>
          ))}
        </ul>
      </ToolboxSection>
    </>
  );
};

export default ToolsPage;
