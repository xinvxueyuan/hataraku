import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { compactLink } from "@hataraku/components/compact-link";
import { highlightMatches } from "@hataraku/components/highlight";
import { Pager } from "@hataraku/components/pager";

import { ContentFrame } from "#src/components/content-frame.tsx";
import { contentPath, notesTagPath } from "#src/components/content-path.ts";
import { focusRing } from "#src/components/focus-ring.ts";
import { PageHeading } from "#src/components/page-heading.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { SearchForm } from "#src/components/search-form.tsx";
import { SiteLink } from "#src/components/site-link.tsx";
import { TitleTransition } from "#src/components/title-transition.tsx";
import { timelineCategoryLabel } from "#src/lib/content-labels.ts";
import { searchDocs } from "#src/lib/search-docs.ts";
import { readPage, readQuery } from "#src/lib/search-params.ts";
import type { SearchParam } from "#src/lib/search-params.ts";
import { buildSearchView } from "#src/lib/search-view.ts";
import type {
  SearchEmptyReason,
  SearchSummaryData,
  SearchView,
} from "#src/lib/search-view.ts";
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

const EmptyStateLink = ({
  children,
  href,
}: {
  children: ReactNode;
  href: Route;
}) => (
  <Link
    className={`${focusRing} hover:text-ring rounded-sm underline underline-offset-4`}
    href={href}
  >
    {children}
  </Link>
);

interface EmptyStateCopy {
  advice: ReactNode;
  message: ReactNode;
}

const emptyStateContent = (
  query: string,
  reason: SearchEmptyReason
): EmptyStateCopy => {
  if (reason === "page-exhausted") {
    return {
      advice: (
        <>
          <EmptyStateLink href={searchHref(query, 1)}>
            回到第一页
          </EmptyStateLink>
          ，或者换一个更短的关键词。
        </>
      ),
      message: "这一页没有结果了。",
    };
  }

  if (reason === "query-too-short") {
    return {
      advice: (
        <>
          换一个更具体的词试试，或者{" "}
          <EmptyStateLink href="/blog">去看全部文章</EmptyStateLink>。
        </>
      ),
      message: (
        <>「{query}」只有一个字，命中的范围太宽，暂时没有可展示的内容。</>
      ),
    };
  }

  if (reason === "query-too-long") {
    return {
      advice: (
        <>
          试试更短的词，或者{" "}
          <EmptyStateLink href="/blog">去看全部文章</EmptyStateLink>。
        </>
      ),
      message: (
        <>这个关键词有点长（{query.length} 个字），很少会整段出现在文章里。</>
      ),
    };
  }

  if (reason === "no-match") {
    return {
      advice: (
        <>
          试试更短的词，或者{" "}
          <EmptyStateLink href="/blog">去看全部文章</EmptyStateLink>。
        </>
      ),
      message: (
        <>
          没有找到与「{query}」匹配的内容。它可能还没被写过，或者用了别的说法。
        </>
      ),
    };
  }

  throw new TypeError("Unhandled search empty reason");
};

/** Empty-result advice: one shell, with copy chosen by why the results are empty. */
const SearchEmptyState = ({
  query,
  reason,
}: {
  query: string;
  reason: SearchEmptyReason;
}) => {
  const { advice, message } = emptyStateContent(query, reason);

  return (
    <div className="surface-panel flex max-w-2xl flex-col gap-2 p-5">
      <p className="text-muted-foreground">{message}</p>
      <p className="text-sm">{advice}</p>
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

const directHitPath = (hit: SearchHitData): string | undefined => {
  if (hit.kind === "author") {
    return hit.slug === null ? "/authors" : `/authors/${hit.slug}`;
  }

  return TOOLBOX_PATHS.get(hit.kind);
};

const HitTitle = ({ hit, query }: { hit: SearchHitData; query: string }) => {
  const title = highlightMatches(hit.title, query);

  const className = `${focusRing} font-heading hover:text-ring rounded-sm text-xl font-bold tracking-tight`;

  const toolboxPath = directHitPath(hit);

  if (toolboxPath !== undefined) {
    return (
      <SiteLink className={className} href={toolboxPath}>
        {title}
      </SiteLink>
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
    className="content-row flex flex-col items-start gap-2 p-4"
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
        <span className="label-chip shrink-0">
          {TOOLBOX_KIND_LABELS.get(hit.kind)}
        </span>
      )}
      {hit.kind === "timeline" && hit.categorySlug !== null ? (
        <span className="label-chip shrink-0">
          {timelineCategoryLabel(hit.categorySlug)}
        </span>
      ) : null}
      {hit.kind !== "post" || hit.categorySlug === null ? null : (
        <Link
          className={`${focusRing} hover:text-ring max-w-full rounded-sm hover:underline`}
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

const SearchSummary = ({ summary }: { summary: SearchSummaryData | null }) => {
  if (summary === null) {
    return <p className="text-muted-foreground">输入关键词开始搜索。</p>;
  }

  const parts = [
    summary.siteCount === 0 ? "" : `${summary.siteCount} 条站内内容`,
    summary.docCount === 0 ? "" : `${summary.docCount} 篇文档`,
  ].filter((part) => part !== "");

  return (
    <p
      className="text-muted-foreground text-sm leading-relaxed"
      data-slot="search-count"
    >
      找到 {summary.total} 条结果
      {parts.length > 1 ? `（${parts.join("、")}）` : ""}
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
          <li className="content-row p-4" key={hit.slug}>
            <Link
              className={`${focusRing} font-heading hover:text-ring rounded-sm text-xl font-bold tracking-tight`}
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

const SearchResults = ({
  categoryNames,
  query,
  view,
}: {
  categoryNames: ReadonlyMap<string, string>;
  query: string;
  view: SearchView<SearchHitData>;
}) => (
  <>
    {view.emptyReason === null ? null : (
      <SearchEmptyState query={query} reason={view.emptyReason} />
    )}
    <DocsSection hits={view.docHits} query={query} />
    {view.sections.map((section) => (
      <SearchSection
        categoryNames={categoryNames}
        hits={section.hits}
        id={section.id}
        key={section.id}
        label={section.label}
        query={query}
        slot={section.slot}
      />
    ))}
  </>
);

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
  const view = buildSearchView({ docHits, query, result });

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
          <SearchSummary summary={view.summary} />
        </div>
        <SearchResults
          categoryNames={categoryNames}
          query={query}
          view={view}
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
