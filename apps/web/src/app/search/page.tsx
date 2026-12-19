import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { compactLink } from "@hataraku/components/compact-link";
import { highlightMatches } from "@hataraku/components/highlight";
import { Pager } from "@hataraku/components/pager";

import { baFocusRing } from "#src/components/ba-focus.ts";
import { ContentFrame } from "#src/components/content-frame.tsx";
import { contentPath, notesTagPath } from "#src/components/content-path.ts";
import { PageHeading } from "#src/components/page-heading.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { SearchForm } from "#src/components/search-form.tsx";
import { TitleTransition } from "#src/components/title-transition.tsx";
import { timelineCategoryLabel } from "#src/lib/content-labels.ts";
import { searchDocs } from "#src/lib/search-docs.ts";
import { readPage, readQuery } from "#src/lib/search-params.ts";
import type { SearchParam } from "#src/lib/search-params.ts";
import { docs } from "#src/server/docs.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * Search. Ranking, prefix matching and the Chinese tokenizer live in the procedure (the in-process
 * Orama index), so this page only renders what came back — filtering again here would fight it.
 *
 * The field is a client component because it debounces input; the results stay on the server so a
 * shared `/search?q=…` link is rendered with its matches before hydration.
 */

export const generateMetadata = async () => {
  const metadata = await pageMetadata({
    description:
      "按关键词检索站内内容与文档。输入后会直接更新地址，结果可分享。",
    path: "/search",
    robots: { follow: true, index: false },
    title: "搜索",
  });

  return metadata;
};

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeZone: "Asia/Shanghai",
});

const PAGE_SIZE = 20;

interface PageProps {
  searchParams: Promise<{ page?: SearchParam; q?: SearchParam }>;
}

const searchHref = (query: string, page: number): Route => {
  const params = new URLSearchParams();

  if (query !== "") {
    params.set("q", query);
  }

  if (page > 1) {
    params.set("page", String(page));
  }

  const search = params.toString();

  return search === "" ? "/search" : `/search?${search}`;
};

/** Empty-result advice: say what happened and what to try next, not "no data". */
const EmptyResult = ({ query, total }: { query: string; total: number }) => {
  if (total > 0) {
    return (
      <div className="ba-card flex max-w-2xl flex-col gap-2 p-5">
        <p className="text-muted-foreground">这一页没有结果了。</p>
        <p className="text-sm">
          <Link
            className={`${baFocusRing} hover:text-ring rounded-sm underline underline-offset-4`}
            href={searchHref(query, 1)}
          >
            回到第一页
          </Link>
          ，或者换一个更短的关键词。
        </p>
      </div>
    );
  }

  if (query.length <= 1) {
    return (
      <div className="ba-card flex max-w-2xl flex-col gap-2 p-5">
        <p className="text-muted-foreground">
          「{query}」只有一个字，命中的范围太宽，暂时没有可展示的内容。
        </p>
        <p className="text-sm">
          换一个更具体的词试试，或者{" "}
          <Link
            className={`${baFocusRing} hover:text-ring rounded-sm underline underline-offset-4`}
            href="/blog"
          >
            去看全部文章
          </Link>
          。
        </p>
      </div>
    );
  }

  if (query.length > 24) {
    return (
      <div className="ba-card flex max-w-2xl flex-col gap-2 p-5">
        <p className="text-muted-foreground">
          这个关键词有点长（{query.length} 个字），很少会整段出现在文章里。
        </p>
        <p className="text-sm">
          试试更短的词，或者{" "}
          <Link
            className={`${baFocusRing} hover:text-ring rounded-sm underline underline-offset-4`}
            href="/blog"
          >
            去看全部文章
          </Link>
          。
        </p>
      </div>
    );
  }

  return (
    <div className="ba-card flex max-w-2xl flex-col gap-2 p-5">
      <p className="text-muted-foreground">
        没有找到与「{query}
        」匹配的内容。它可能还没被写过，或者用了别的说法。
      </p>
      <p className="text-sm">
        试试更短的词，或者{" "}
        <Link
          className={`${baFocusRing} hover:text-ring rounded-sm underline underline-offset-4`}
          href="/blog"
        >
          去看全部文章
        </Link>
        。
      </p>
    </div>
  );
};

type SearchResultData = Awaited<ReturnType<typeof serverCall.search.query>>;

type SearchHitData = SearchResultData["items"][number];

type DocHit = ReturnType<typeof searchDocs>[number];

const TOOLBOX_PATHS = new Map<
  SearchHitData["kind"],
  "/toolbox/devices" | "/toolbox/friends" | "/toolbox/skills" | "/toolbox/tools"
>([
  ["tool", "/toolbox/tools"],
  ["device", "/toolbox/devices"],
  ["skill", "/toolbox/skills"],
  ["friend", "/toolbox/friends"],
]);

const TOOLBOX_KIND_LABELS = new Map<SearchHitData["kind"], string>([
  ["tool", "工具"],
  ["device", "设备"],
  ["skill", "技能"],
  ["friend", "友链"],
]);

const DiaryHitLink = ({
  className,
  hit,
  title,
}: {
  className: string;
  hit: SearchHitData;
  title: ReactNode;
}) => {
  const { slug } = hit;

  if (slug === null || slug === "") {
    return (
      <Link className={className} href="/diary">
        {title}
      </Link>
    );
  }

  return (
    <Link className={className} href={`/diary/${encodeURIComponent(slug)}`}>
      <TitleTransition name={`diary-title-${hit.id}`}>
        <span>{title}</span>
      </TitleTransition>
    </Link>
  );
};

const HitTitle = ({ hit, query }: { hit: SearchHitData; query: string }) => {
  const title = highlightMatches(hit.title, query);

  const className = `${baFocusRing} font-heading hover:text-ring rounded-sm text-xl font-bold tracking-tight`;

  const toolboxPath = TOOLBOX_PATHS.get(hit.kind);

  if (toolboxPath !== undefined) {
    return (
      <Link className={className} href={toolboxPath}>
        {title}
      </Link>
    );
  }

  if (hit.kind === "album") {
    return (
      <Link
        className={className}
        href={
          hit.albumId === null
            ? "/albums"
            : contentPath("/albums", {
                id: hit.albumId,
                slug: hit.slug,
                slugOnly: hit.slugOnly,
              })
        }
      >
        {hit.albumId === null ? (
          title
        ) : (
          <TitleTransition name={`album-title-${hit.albumId}`}>
            <span>{title}</span>
          </TitleTransition>
        )}
      </Link>
    );
  }

  if (hit.kind === "changelog") {
    return (
      <Link
        className={className}
        href={
          hit.slug === null || hit.slug === ""
            ? "/changelog"
            : `/changelog#${encodeURIComponent(hit.slug)}`
        }
      >
        {title}
      </Link>
    );
  }

  if (hit.kind === "timeline") {
    return (
      <Link
        className={className}
        href={
          hit.slug === null || hit.slug === ""
            ? "/about"
            : `/about#timeline-${encodeURIComponent(hit.slug)}`
        }
      >
        {title}
      </Link>
    );
  }

  if (hit.kind === "diary") {
    return <DiaryHitLink className={className} hit={hit} title={title} />;
  }

  if (hit.kind === "note") {
    return (
      <Link
        className={className}
        href={
          hit.slug === null || hit.slug === "" ? "/notes" : `/notes/${hit.slug}`
        }
      >
        {title}
      </Link>
    );
  }

  if (hit.kind === "project") {
    return (
      <Link className={className} href={`/projects/${hit.slug ?? ""}`}>
        <TitleTransition name={`project-title-${hit.id}`}>
          <span>{title}</span>
        </TitleTransition>
      </Link>
    );
  }

  const postLink = (
    <Link
      className={className}
      href={
        hit.postId === null
          ? "/blog"
          : contentPath("/blog", {
              id: hit.postId,
              slug: hit.slug,
              slugOnly: hit.slugOnly,
            })
      }
    >
      {hit.postId === null ? (
        title
      ) : (
        <TitleTransition name={`post-title-${hit.postId}`}>
          <span>{title}</span>
        </TitleTransition>
      )}
    </Link>
  );

  return postLink;
};

const HitTags = ({ hit }: { hit: SearchHitData }) => (
  <>
    {hit.tags.slice(0, 3).map((tag) => {
      if (hit.kind === "post") {
        return (
          <Link
            className={`${compactLink} hover:underline`}
            href={`/blog?tag=${encodeURIComponent(tag)}`}
            key={tag}
          >
            #{tag}
          </Link>
        );
      }

      if (hit.kind === "note") {
        return (
          <Link
            className={`${compactLink} hover:underline`}
            href={notesTagPath(tag)}
            key={tag}
          >
            #{tag}
          </Link>
        );
      }

      return (
        <span className="max-w-full" key={tag}>
          #{tag}
        </span>
      );
    })}
    {hit.tags.length > 3 ? (
      <span className="shrink-0">+{hit.tags.length - 3}</span>
    ) : null}
  </>
);

/**
 * One DB hit. The index returns articles, notes, projects and the four toolbox shelves, so the row
 * keeps the common shape (title, description, snippet, date, tags) and branches only on the link
 * target, the toolbox kind badge and the tag destination.
 */
const SearchHitRow = ({
  categoryNames,
  hit,
  query,
}: {
  categoryNames: ReadonlyMap<string, string>;
  hit: SearchHitData;
  query: string;
}) => (
  <li
    className="ba-content-row flex flex-col items-start gap-2 p-4"
    data-kind={hit.kind}
    data-slot="search-hit"
  >
    <HitTitle hit={hit} query={query} />

    {hit.description === null ? null : (
      <p className="text-muted-foreground text-sm leading-relaxed">
        {highlightMatches(hit.description, query)}
      </p>
    )}

    {hit.snippet === null ? null : (
      <p
        className="text-muted-foreground text-sm leading-relaxed"
        data-slot="search-snippet"
      >
        {highlightMatches(hit.snippet.text, query, hit.snippet.matches)}
      </p>
    )}

    <div
      className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
      data-slot="search-meta"
    >
      {TOOLBOX_KIND_LABELS.get(hit.kind) === undefined ? null : (
        <span className="ba-chip shrink-0">
          {TOOLBOX_KIND_LABELS.get(hit.kind)}
        </span>
      )}
      {hit.kind === "timeline" && hit.categorySlug !== null ? (
        <span className="ba-chip shrink-0">
          {timelineCategoryLabel(hit.categorySlug)}
        </span>
      ) : null}
      {hit.kind !== "post" || hit.categorySlug === null ? null : (
        <Link
          className={`${baFocusRing} hover:text-ring max-w-full rounded-sm hover:underline`}
          href={`/blog?category=${encodeURIComponent(hit.categorySlug)}`}
        >
          分类：
          {categoryNames.get(hit.categorySlug) ?? hit.categorySlug}
        </Link>
      )}
      {hit.publishedAt === null ? null : (
        <time className="shrink-0" dateTime={hit.publishedAt.toISOString()}>
          {dateFormatter.format(hit.publishedAt)}
        </time>
      )}
      {hit.kind !== "post" || hit.readingMinutes === null ? null : (
        <span className="shrink-0">{hit.readingMinutes} 分钟阅读</span>
      )}
      <HitTags hit={hit} />
    </div>
  </li>
);

const SearchSection = ({
  categoryNames,
  hits,
  id,
  label,
  query,
  slot,
}: {
  categoryNames: ReadonlyMap<string, string>;
  hits: readonly SearchHitData[];
  id: string;
  label: string;
  query: string;
  slot: string;
}) => (
  <section aria-labelledby={id} className="flex flex-col gap-3">
    <div className="flex items-baseline justify-between border-b pb-2">
      <h2
        className="font-heading text-sm font-semibold tracking-wide uppercase"
        id={id}
      >
        {label}
      </h2>
      <span className="text-muted-foreground text-xs">
        本页 {hits.length} 条
      </span>
    </div>
    <ul className="flex flex-col gap-3" data-slot={slot}>
      {hits.map((hit) => (
        <SearchHitRow
          categoryNames={categoryNames}
          hit={hit}
          key={`${hit.kind}-${hit.id}`}
          query={query}
        />
      ))}
    </ul>
  </section>
);

const SearchSummary = ({
  docCount,
  result,
}: {
  docCount: number;
  result: SearchResultData | null;
}) => {
  if (result === null) {
    return <p className="text-muted-foreground">输入关键词开始搜索。</p>;
  }

  const parts = [
    result.total === 0 ? "" : `${result.total} 条站内内容`,
    docCount === 0 ? "" : `${docCount} 篇文档`,
  ].filter((part) => part !== "");

  return (
    <p
      className="text-muted-foreground text-sm leading-relaxed"
      data-slot="search-count"
    >
      找到 {result.total + docCount} 条结果
      {parts.length === 0 ? "" : `（${parts.join("、")}）`}
    </p>
  );
};

const DocsSection = ({
  hits,
  query,
}: {
  hits: readonly DocHit[];
  query: string;
}) => {
  if (hits.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="search-docs-heading"
      className="flex flex-col gap-3"
    >
      <div className="flex items-baseline justify-between border-b pb-2">
        <h2
          className="font-heading text-sm font-semibold tracking-wide uppercase"
          id="search-docs-heading"
        >
          文档
        </h2>
        <span className="text-muted-foreground text-xs">{hits.length} 篇</span>
      </div>
      <ul className="flex flex-col gap-3" data-slot="search-docs">
        {hits.map((hit) => (
          <li className="ba-content-row p-4" key={hit.slug}>
            <Link
              className={`${baFocusRing} font-heading hover:text-ring rounded-sm text-xl font-bold tracking-tight`}
              href={`/docs/${hit.slug}`}
            >
              <TitleTransition
                name={`doc-title-${encodeURIComponent(hit.slug)}`}
              >
                <span>{highlightMatches(hit.title, query)}</span>
              </TitleTransition>
            </Link>
            {hit.description === undefined ? null : (
              <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
                {highlightMatches(hit.description, query)}
              </p>
            )}
            {hit.snippet === undefined ? null : (
              <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
                {highlightMatches(hit.snippet, query)}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

const DbSections = ({
  categoryNames,
  hits,
  query,
}: {
  categoryNames: ReadonlyMap<string, string>;
  hits: readonly SearchHitData[];
  query: string;
}) => {
  const postHits = hits.filter((hit) => hit.kind === "post");
  const noteHits = hits.filter((hit) => hit.kind === "note");
  const diaryHits = hits.filter((hit) => hit.kind === "diary");
  const projectHits = hits.filter((hit) => hit.kind === "project");
  const albumHits = hits.filter((hit) => hit.kind === "album");
  const changelogHits = hits.filter((hit) => hit.kind === "changelog");
  const timelineHits = hits.filter((hit) => hit.kind === "timeline");

  const toolboxHits = hits.filter(
    (hit) => TOOLBOX_PATHS.get(hit.kind) !== undefined
  );

  return (
    <>
      {postHits.length === 0 ? null : (
        <SearchSection
          categoryNames={categoryNames}
          hits={postHits}
          id="search-posts-heading"
          label="文章"
          query={query}
          slot="search-results"
        />
      )}
      {noteHits.length === 0 ? null : (
        <SearchSection
          categoryNames={categoryNames}
          hits={noteHits}
          id="search-notes-heading"
          label="微言"
          query={query}
          slot="search-notes"
        />
      )}
      {diaryHits.length === 0 ? null : (
        <SearchSection
          categoryNames={categoryNames}
          hits={diaryHits}
          id="search-diary-heading"
          label="日记"
          query={query}
          slot="search-diary"
        />
      )}
      {projectHits.length === 0 ? null : (
        <SearchSection
          categoryNames={categoryNames}
          hits={projectHits}
          id="search-projects-heading"
          label="项目"
          query={query}
          slot="search-projects"
        />
      )}
      {albumHits.length === 0 ? null : (
        <SearchSection
          categoryNames={categoryNames}
          hits={albumHits}
          id="search-albums-heading"
          label="相册"
          query={query}
          slot="search-albums"
        />
      )}
      {changelogHits.length === 0 ? null : (
        <SearchSection
          categoryNames={categoryNames}
          hits={changelogHits}
          id="search-changelog-heading"
          label="更新日志"
          query={query}
          slot="search-changelog"
        />
      )}
      {timelineHits.length === 0 ? null : (
        <SearchSection
          categoryNames={categoryNames}
          hits={timelineHits}
          id="search-timeline-heading"
          label="时间线"
          query={query}
          slot="search-timeline"
        />
      )}
      {toolboxHits.length === 0 ? null : (
        <SearchSection
          categoryNames={categoryNames}
          hits={toolboxHits}
          id="search-toolbox-heading"
          label="工具箱"
          query={query}
          slot="search-toolbox"
        />
      )}
    </>
  );
};

const SearchPage = async ({ searchParams }: PageProps) => {
  const { page: rawPage, q } = await searchParams;
  const query = readQuery(q);
  const page = readPage(rawPage);

  const [result, categories] = await Promise.all([
    query.length === 0
      ? null
      : serverCall.search.query({ page, pageSize: PAGE_SIZE, q: query }),
    serverCall.taxonomy.categories(),
  ]);

  const categoryNames = new Map(
    categories.map((category) => [category.slug, category.name])
  );

  // Repository docs have no pagination; introduce them on the first page only so later pages
  // stay aligned with the database pager instead of repeating the same docs above every page.
  const docHits = page === 1 && query.length > 0 ? searchDocs(docs, query) : [];

  return (
    <ContentFrame>
      <PageHeading
        description="按关键词检索站内内容与文档。输入后会直接更新地址，结果可分享。"
        title="搜索"
      />
      <div className="flex flex-col gap-6 wrap-anywhere">
        <div className="max-w-3xl">
          <SearchForm query={query} />
        </div>

        <div aria-live="polite" aria-atomic="true">
          <SearchSummary docCount={docHits.length} result={result} />
        </div>
        {result !== null &&
        result.items.length === 0 &&
        docHits.length === 0 ? (
          <EmptyResult query={query} total={result.total} />
        ) : null}
        <DocsSection hits={docHits} query={query} />
        <DbSections
          categoryNames={categoryNames}
          hits={result?.items ?? []}
          query={query}
        />
        {result === null ? null : (
          <Pager
            currentPage={result.page}
            hrefFor={(target) => searchHref(query, target)}
            label="搜索结果分页"
            totalPages={result.totalPages}
          />
        )}
      </div>
    </ContentFrame>
  );
};

export default SearchPage;
