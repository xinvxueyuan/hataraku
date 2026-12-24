import type { Metadata } from "next";
import Link from "next/link";

import { AuthorAvatar } from "#src/components/author-byline.tsx";
import { SiteLink } from "#src/components/site-link.tsx";
import { absoluteUrl, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { socialCardUrl } from "#src/lib/social-card.ts";
import { loadAuthor } from "#src/server/authors.ts";
import { serverCall } from "#src/server/query.ts";

export const generateMetadata = async ({
  params,
}: PageProps<"/authors/[slug]">): Promise<Metadata> => {
  const { slug } = await params;
  const [author, origin] = await Promise.all([loadAuthor(slug), siteOrigin()]);
  const path = `/authors/${slug}`;

  const image = socialCardUrl(origin, {
    category: "作者",
    description: author.bio,
    title: author.displayName,
  });

  return {
    alternates: {
      canonical: path,
      types: {
        "application/atom+xml": `${path}/atom.xml`,
        "application/feed+json": `${path}/feed.json`,
        "application/rss+xml": `${path}/rss.xml`,
      },
    },
    description: author.bio ?? `${author.displayName} 在玖弦小站的作品`,
    openGraph: {
      images: [image],
      title: author.displayName,
      type: "profile",
      url: path,
    },
    title: author.displayName,
  };
};

const AuthorPage = async ({ params }: PageProps<"/authors/[slug]">) => {
  const { slug } = await params;

  const [author, works, origin] = await Promise.all([
    loadAuthor(slug),
    serverCall.authors.works({ slug }),
    siteOrigin(),
  ]);

  const path = `/authors/${slug}`;

  const groups = [
    {
      items: works.articles.map((item) => ({
        href: `/blog/${item.slug ?? item.id}`,
        title: item.title,
      })),
      title: "写作",
    },
    {
      items: works.projects.map((item) => ({
        href: `/projects/${item.slug}`,
        title: item.title,
      })),
      title: "项目",
    },
    {
      items: works.notes.map((item) => ({
        href: `/notes/${item.slug}`,
        title: item.title,
      })),
      title: "微言",
    },
    {
      items: works.diary.map((item) => ({
        href: `/diary/${item.slug}`,
        title: item.title ?? item.slug,
      })),
      title: "日记",
    },
    {
      items: works.albums.map((item) => ({
        href: `/albums/${item.slug ?? item.id}`,
        title: item.title,
      })),
      title: "相册",
    },
    {
      items: works.changes.map((item) => ({
        href: "/changelog",
        title: item.title ?? item.slug,
      })),
      title: "更新日志",
    },
  ];

  return (
    <article className="flex flex-col gap-12">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@id": absoluteUrl(origin, path),
              "@type": "Person",
              description: author.bio ?? "",
              name: author.displayName,
              sameAs: author.links,
              url: absoluteUrl(origin, path),
            },
          ],
        }}
      />
      <header className="border-border flex flex-col items-start gap-4 border-b pb-10">
        <Link
          className="text-muted-foreground hover:text-ring text-sm"
          href="/authors"
        >
          ← 全部作者
        </Link>
        <AuthorAvatar author={author} />
        <h1 className="font-heading text-5xl font-semibold">
          {author.displayName}
        </h1>
        {author.bio !== null && author.bio !== "" ? (
          <p className="font-serif text-lg">{author.bio}</p>
        ) : null}
        <div className="flex flex-wrap gap-4">
          {author.links.map((link) => (
            <a
              className="text-ring underline"
              href={link}
              key={link}
              rel="me noreferrer"
            >
              {link}
            </a>
          ))}
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <a href={`${path}/rss.xml`}>RSS</a>
          <a href={`${path}/atom.xml`}>Atom</a>
          <a href={`${path}/feed.json`}>JSON Feed</a>
        </div>
      </header>
      {groups.flatMap((group) =>
        group.items.length === 0
          ? []
          : [
              <section className="flex flex-col gap-4" key={group.title}>
                <h2 className="font-heading text-2xl font-semibold">
                  {group.title}
                </h2>
                <ul className="flex flex-col">
                  {group.items.map((item) => (
                    <li className="content-row" key={item.href}>
                      <SiteLink
                        className="hover:text-ring inline-flex min-h-11 items-center py-3"
                        href={item.href}
                      >
                        {item.title}
                      </SiteLink>
                    </li>
                  ))}
                </ul>
              </section>,
            ]
      )}
    </article>
  );
};

export default AuthorPage;
