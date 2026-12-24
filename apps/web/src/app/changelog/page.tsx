import Link from "next/link";
import type { ReactNode } from "react";

import { focusRing } from "@hataraku/components/focus-ring";
import { Pager } from "@hataraku/components/pager";
import { Badge } from "@hataraku/ui/components/badge";

import { ContentFrame } from "#src/components/content-frame.tsx";
import { formatDisplayDate } from "#src/components/display-date.ts";
import { PageHeading } from "#src/components/page-heading.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { prepareBody } from "#src/lib/prepare-body.ts";
import { readPage } from "#src/lib/search-params.ts";
import type { SearchParam } from "#src/lib/search-params.ts";
import { collectionPageSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { renderMdxWithToc } from "#src/server/mdx.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * The changelog, newest release first.
 *
 * `changes` is the structured list the site writes into each entry; older entries may also carry a
 * markdown body. Both render, and each version gets an anchor so a release can be linked directly.
 */

export const generateMetadata = async () => {
  const [metadata, latest] = await Promise.all([
    pageMetadata({
      description: "站点的版本迭代记录与变更清单。",
      path: "/changelog",
      title: "更新日志",
    }),
    serverCall.content.changelog.list({ page: 1, pageSize: 1 }),
  ]);

  return latest.total === 0
    ? { ...metadata, robots: { follow: true, index: false } }
    : metadata;
};

const PAGE_SIZE = 10;

type ChangelogEntry = Awaited<
  ReturnType<typeof serverCall.content.changelog.list>
>["items"][number];

const hrefFor = (page: number): string =>
  page <= 1 ? "/changelog" : `/changelog?page=${page}`;

const ChangelogItem = ({
  body,
  entry,
}: {
  body: ReactNode | null;
  entry: ChangelogEntry;
}) => {
  const date = formatDisplayDate(entry.releasedAt ?? entry.createdAt);

  return (
    <article
      className="content-row flex flex-col gap-3 p-5 sm:p-6"
      id={entry.slug}
    >
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="font-heading text-2xl font-bold tracking-tight">
          <a
            className={`${focusRing} hover:underline hover:underline-offset-4`}
            href={`#${entry.slug}`}
          >
            {entry.version}
          </a>
        </h2>
        {entry.highlight ? <Badge>重点版本</Badge> : null}
        {date === null ? null : (
          <time
            className="text-muted-foreground text-xs"
            dateTime={entry.releasedAt ?? entry.createdAt.toISOString()}
          >
            {date}
          </time>
        )}
      </header>

      {entry.title === null ? null : (
        <p className="font-medium">{entry.title}</p>
      )}

      {entry.changes.length === 0 ? null : (
        <ul className="marker:text-muted-foreground text-muted-foreground list-disc space-y-1 pl-5 text-sm">
          {entry.changes.map((change) => (
            <li key={change}>{change}</li>
          ))}
        </ul>
      )}

      {body === null ? null : (
        <div className="prose prose-sm prose-neutral dark:prose-invert max-w-none [&_h2]:scroll-mt-20 [&_h3]:scroll-mt-20">
          {body}
        </div>
      )}
    </article>
  );
};

interface PageProps {
  searchParams: Promise<{ page?: SearchParam }>;
}

const ChangelogPage = async ({ searchParams }: PageProps) => {
  const { page: rawPage } = await searchParams;
  const page = readPage(rawPage);

  const [result, origin] = await Promise.all([
    serverCall.content.changelog.list({
      page,
      pageSize: PAGE_SIZE,
    }),
    siteOrigin(),
  ]);

  const renderedBodies = new Map(
    await Promise.all(
      result.items.map(async (entry) => {
        const source = entry.bodyMd?.trim() ?? "";

        if (source === "") {
          return [entry.id, null] as const;
        }

        const rendered = await renderMdxWithToc(
          prepareBody(source, entry.title ?? entry.version)
        );

        return [entry.id, rendered.content] as const;
      })
    )
  );

  const changelogUrl = absoluteUrl(origin, "/changelog");

  const changelogGraph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageSchema({
        description: "站点的版本迭代记录与变更清单。",
        items: result.items.map((entry) => ({
          name: entry.title ?? entry.version,
          url: `${changelogUrl}#${entry.slug}`,
        })),
        locale: SITE_LOCALE,
        origin,
        title: "更新日志",
        totalItems: result.total,
        url: changelogUrl,
      }),
    ],
  };

  return (
    <ContentFrame>
      <JsonLd data={changelogGraph} />
      <PageHeading
        description={`共 ${result.total} 次版本记录，按发布时间从新到旧排列。`}
        title="更新日志"
      />

      {result.items.length === 0 ? (
        <p className="text-muted-foreground surface-panel max-w-2xl p-6 leading-relaxed">
          {result.total === 0 ? (
            <>
              还没有更新记录。第一次版本发布后，会按时间出现在这里——先去{" "}
              <Link className={`${focusRing} underline`} href="/projects">
                项目
              </Link>{" "}
              看看在做什么，或者回到{" "}
              <Link className={`${focusRing} underline`} href="/">
                首页
              </Link>
              。
            </>
          ) : (
            <>
              这一页没有记录。{" "}
              <Link className={`${focusRing} underline`} href="/changelog">
                回到第一页
              </Link>
              。
            </>
          )}
        </p>
      ) : (
        <ol className="flex flex-col gap-3" data-slot="changelog-list">
          {result.items.map((entry) => (
            <li key={entry.id}>
              <ChangelogItem
                body={renderedBodies.get(entry.id) ?? null}
                entry={entry}
              />
            </li>
          ))}
        </ol>
      )}

      <Pager
        currentPage={result.page}
        hrefFor={hrefFor}
        label="更新日志分页"
        totalPages={result.totalPages}
      />
    </ContentFrame>
  );
};

export default ChangelogPage;
