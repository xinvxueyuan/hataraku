import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ArticleToc, ArticleTocMobile } from "#src/components/article-toc.tsx";
import { contentPath } from "#src/components/content-path.ts";
import { PostCover } from "#src/components/post-cover.tsx";
import { absoluteUrl, dateOnly, siteOrigin } from "#src/components/site.ts";
import { renderMdxWithToc } from "#src/server/mdx.ts";
import { getQueryClient, serverApi } from "#src/server/query.ts";

/**
 * Article page. The body is MDX stored in Postgres and rendered on the server by `renderMdxWithToc`,
 * which owns the sandbox that keeps a body from evaluating code.
 */

interface PageProps {
  params: Promise<{ segment: string }>;
}

/**
 * The page already renders the title in its own h1, so the body's matching "# title" is removed and
 * any other "#" is demoted to "##". One h1 per document keeps the outline correct without asking
 * authors to remember that the page and the body share a heading.
 */
const prepareBody = (bodyMd: string, title: string): string => {
  const lines = bodyMd.split("\n");
  const output: string[] = [];
  let fence: string | null = null;
  let removedTitle = false;

  for (const line of lines) {
    const trimmed = line.trimStart();

    if (fence !== null) {
      output.push(line);

      if (trimmed.startsWith(fence)) {
        fence = null;
      }

      continue;
    }

    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      fence = trimmed.slice(0, 3);
      output.push(line);
      continue;
    }

    const heading = /^#\s+(?<title>.*)$/u.exec(trimmed);

    if (heading !== null) {
      if (!removedTitle && heading.groups?.title?.trim() === title.trim()) {
        removedTitle = true;
        continue;
      }

      output.push(line.replace(/^(?<indent>\s*)#\s+/u, "$<indent>## "));
      continue;
    }

    output.push(line);
  }

  return output.join("\n");
};

/**
 * Reads the post through the API server and turns a missing or unpublished slug into a 404.
 *
 * The procedure is public, so its only failure for a detail read is NOT_FOUND; anything else is a
 * real fault and is left to Next to report rather than being flattened into a 404.
 */
const loadPost = async (segment: string) => {
  const queryClient = getQueryClient();
  const options = serverApi.posts.byRef.queryOptions({ input: { segment } });

  await queryClient.query(options).catch(() => {
    notFound();
  });

  const post = queryClient.getQueryData(options.queryKey);

  if (post === undefined) {
    notFound();
  }

  return post;
};

export const generateMetadata = async ({
  params,
}: PageProps): Promise<Metadata> => {
  const { segment } = await params;
  const post = await loadPost(segment);
  const origin = await siteOrigin();

  const published =
    post.publishedAt === null ? "" : (dateOnly(post.publishedAt) ?? "");

  const card = new URLSearchParams({ title: post.title });

  if (post.description !== null) {
    card.set("description", post.description);
  }

  if (post.category !== null) {
    card.set("category", post.category.name);
  }

  if (published !== "") {
    card.set("date", published);
  }

  const image = absoluteUrl(origin, `/api/og?${card.toString()}`);

  return {
    alternates: { canonical: contentPath("/blog", post) },
    description: post.description ?? undefined,
    openGraph: {
      description: post.description ?? undefined,
      images: [
        {
          alt: `${post.title} 的分享图`,
          height: 630,
          url: image,
          width: 1200,
        },
      ],
      title: post.title,
      type: "article",
      url: contentPath("/blog", post),
    },
    title: post.title,
  };
};

const PostPage = async ({ params }: PageProps) => {
  const { segment } = await params;
  const post = await loadPost(segment);

  const prepared =
    post.bodyMd === null ? null : prepareBody(post.bodyMd, post.title);

  const rendered = prepared === null ? null : await renderMdxWithToc(prepared);
  const headings = rendered?.headings ?? [];

  return (
    <section
      className="flex w-full flex-col gap-6 xl:flex-row xl:items-start xl:gap-10"
      data-slot="post"
    >
      {headings.length > 0 ? <ArticleTocMobile headings={headings} /> : null}

      <article className="flex min-w-0 flex-1 flex-col gap-8 wrap-anywhere xl:max-w-3xl">
        <PostCover
          aspectClassName="aspect-[2/1]"
          coverKey={post.coverKey}
          sizes="(min-width: 768px) 768px, 100vw"
          title={post.title}
        />

        <header className="flex flex-col gap-3">
          <h1 className="font-heading text-5xl leading-tight font-semibold tracking-tight">
            {post.title}
          </h1>
          {post.description === null ? null : (
            <p className="text-muted-foreground">{post.description}</p>
          )}
        </header>

        {rendered === null ? (
          <p className="text-muted-foreground">这篇文章还没有正文。</p>
        ) : (
          <div
            className="prose prose-neutral dark:prose-invert max-w-prose [&_h2]:scroll-mt-20 [&_h3]:scroll-mt-20 [&_h4]:scroll-mt-20"
            data-slot="post-body"
          >
            {rendered.content}
          </div>
        )}
      </article>

      {headings.length > 0 ? <ArticleToc headings={headings} /> : null}
    </section>
  );
};

export default PostPage;
