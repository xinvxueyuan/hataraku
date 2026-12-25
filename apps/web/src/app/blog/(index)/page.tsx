import type { Route } from "next";
import Link from "next/link";

import { compactLink } from "@hataraku/components/compact-link";
import { Pager } from "@hataraku/components/pager";

import { ContentFrame } from "#src/components/content-frame.tsx";
import { contentPath } from "#src/components/content-path.ts";
import { focusRing } from "#src/components/focus-ring.ts";
import { PageHeading } from "#src/components/page-heading.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { PostCard } from "#src/components/post-card.tsx";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { readFilter, readPage } from "#src/lib/search-params.ts";
import type { SearchParam } from "#src/lib/search-params.ts";
import { collectionPageSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * Article list with filtering and pagination.
 *
 * The filter lives in the URL so a filtered list is linkable, and the procedure does the filtering
 * rather than the page: `total` and `totalPages` come back from the same query, so the pager cannot
 * disagree with the rows above it.
 */

export const generateMetadata = async () => {
  const metadata = await pageMetadata({
    description: "按时间排列的全部文章。",
    path: "/blog",
    title: "写作",
  });

  return metadata;
};

const PAGE_SIZE = 10;

const yearFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
});

interface PageProps {
  searchParams: Promise<{
    category?: SearchParam;
    page?: SearchParam;
    tag?: SearchParam;
  }>;
}

/** Builds a list URL that keeps the active filters. */
const listHref = (params: {
  category?: string;
  page?: number;
  tag?: string;
}): Route => {
  const search = new URLSearchParams();

  if (params.category !== undefined) {
    search.set("category", params.category);
  }

  if (params.tag !== undefined) {
    search.set("tag", params.tag);
  }

  if (params.page !== undefined) {
    search.set("page", String(params.page));
  }

  const query = search.toString();

  return query.length === 0 ? "/blog" : `/blog?${query}`;
};

interface TaxonomyNames {
  categoryName?: string;
  tagName?: string;
}

const resolveTaxonomyNames = async (
  category?: string,
  tag?: string
): Promise<TaxonomyNames> => {
  if (category === undefined && tag === undefined) {
    return {};
  }

  const taxonomy = await serverCall.taxonomy.overview();

  return {
    categoryName:
      category === undefined
        ? undefined
        : (taxonomy.categories.find((entry) => entry.slug === category)?.name ??
          category),
    tagName:
      tag === undefined
        ? undefined
        : (taxonomy.tags.find((entry) => entry.slug === tag)?.name ?? tag),
  };
};

const listDescription = (
  total: number,
  { categoryName, tagName }: TaxonomyNames
): string =>
  `共 ${total} 篇${categoryName === undefined ? "" : `，分类：${categoryName}`}${
    tagName === undefined ? "" : `，标签：${tagName}`
  }`;

type PostList = Awaited<ReturnType<typeof serverCall.posts.list>>;

const groupPostsByYear = (posts: PostList["items"]) => {
  const groups = new Map<string, PostList["items"]>();

  for (const post of posts) {
    const year =
      post.publishedAt === null
        ? "未注明日期"
        : yearFormatter.format(post.publishedAt);

    const group = groups.get(year) ?? [];

    group.push(post);
    groups.set(year, group);
  }

  return groups;
};

const collectionFor = (
  origin: string,
  result: PostList,
  page: number,
  isFiltered: boolean
): JsonLdDocument | null => {
  if (page !== 1 || isFiltered) {
    return null;
  }

  const url = absoluteUrl(origin, "/blog");

  return {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageSchema({
        description: "按时间排列的全部文章。",
        items: result.items.map((post) => ({
          name: post.title,
          url: absoluteUrl(origin, contentPath("/blog", post)),
        })),
        locale: SITE_LOCALE,
        origin,
        title: "写作",
        totalItems: result.total,
        url,
      }),
    ],
  };
};

const ArticlePage = async ({ searchParams }: PageProps) => {
  const {
    category: rawCategory,
    page: rawPage,
    tag: rawTag,
  } = await searchParams;

  const category = readFilter(rawCategory);
  const page = readPage(rawPage);
  const tag = readFilter(rawTag);

  const result = await serverCall.posts.list({
    categorySlug: category,
    direction: "desc",
    orderBy: "publishedAt",
    page,
    pageSize: PAGE_SIZE,
    tagSlugs: tag === undefined ? undefined : [tag],
  });

  const names = await resolveTaxonomyNames(category, tag);
  const description = listDescription(result.total, names);

  const origin = await siteOrigin();

  const collection = collectionFor(
    origin,
    result,
    page,
    category !== undefined || tag !== undefined
  );

  const outOfRange = result.total > 0 && page > 1;
  const filtered = category !== undefined || tag !== undefined;

  return (
    <ContentFrame>
      {collection === null ? null : <JsonLd data={collection} />}
      <PageHeading
        aside={
          <div className="flex flex-wrap items-center gap-3">
            {category === undefined && tag === undefined ? null : (
              <Link
                className={`${compactLink} text-sm hover:underline`}
                href="/blog"
              >
                清除筛选
              </Link>
            )}
            {/* eslint-disable-next-line next/no-html-link-for-pages -- a feed route is not a page */}
            <a
              className={`${compactLink} text-muted-foreground text-sm underline-offset-4 hover:underline`}
              href="/rss.xml"
            >
              RSS 订阅
            </a>
          </div>
        }
        description={description}
        title="写作"
      />

      {result.items.length === 0 ? (
        <p className="text-muted-foreground border-ring/60 bg-card/70 max-w-2xl rounded-r-xl border-l-4 py-4 pr-5 pl-5 leading-relaxed">
          {outOfRange ? (
            <>
              这一页没有文章了。{" "}
              <Link
                className={`${focusRing} hover:text-ring rounded-sm underline underline-offset-4`}
                href={listHref({ category, tag })}
              >
                回到第一页
              </Link>
              。
            </>
          ) : null}
          {!outOfRange && !filtered ? "还没有公开文章。" : null}
          {!outOfRange && filtered ? (
            <>
              这个条件下没有文章。换一个筛选，或者{" "}
              <Link
                className={`${focusRing} hover:text-ring rounded-sm underline underline-offset-4`}
                href="/blog"
              >
                回到全部文章
              </Link>{" "}
              看看。
            </>
          ) : null}
        </p>
      ) : (
        <div className="flex flex-col gap-12" data-slot="article-list">
          {[...groupPostsByYear(result.items)].map(
            ([year, posts], groupIndex) => (
              <section
                aria-labelledby={`writing-year-${groupIndex}`}
                className="grid gap-4 md:grid-cols-[7rem_minmax(0,1fr)] md:gap-6"
                key={year}
              >
                <h2
                  className="text-muted-foreground font-heading text-sm font-semibold"
                  id={`writing-year-${groupIndex}`}
                >
                  {year}
                </h2>
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {posts.map((post) => (
                    <PostCard
                      key={post.id}
                      lead={post.id === result.items[0]?.id}
                      post={post}
                      preload={post.id === result.items[0]?.id}
                      tagHref={(tagSlug) =>
                        listHref({ category, tag: tagSlug })
                      }
                    />
                  ))}
                </div>
              </section>
            )
          )}
        </div>
      )}

      <Pager
        currentPage={result.page}
        hrefFor={(targetPage) => listHref({ category, page: targetPage, tag })}
        label="分页"
        totalPages={result.totalPages}
      />
    </ContentFrame>
  );
};

export default ArticlePage;
