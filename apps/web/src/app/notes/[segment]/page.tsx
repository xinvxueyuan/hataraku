import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { Breadcrumbs } from "#src/components/breadcrumbs.tsx";
import { ContentFrame } from "#src/components/content-frame.tsx";
import { MicroEntry } from "#src/components/micro-entry.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { ShareActions } from "#src/components/share-actions.tsx";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { isMissingContent } from "#src/lib/content-lookup.ts";
import { microTitle } from "#src/lib/micro-title.ts";
import { socialCardUrl } from "#src/lib/social-card.ts";
import { articleSchema, breadcrumbSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { decodeSegment } from "#src/lib/url-segment.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * One micro note.
 *
 * The feed is paged, so a note older than the first page would not have its `#slug` anchor there.
 * This route gives every note a stable address, which is what search results and shared links use.
 */

interface PageProps {
  params: Promise<{ segment: string }>;
}

const loadNoteOrNull = cache(async (slug: string) => {
  try {
    return await serverCall.content.micro.bySlug({ slug });
  } catch (error) {
    if (isMissingContent(error)) {
      return null;
    }

    throw error;
  }
});

const loadNote = async (slug: string) => {
  const note = await loadNoteOrNull(slug);

  if (note === null) {
    notFound();
  }

  return note;
};

export const generateMetadata = async ({
  params,
}: PageProps): Promise<Metadata> => {
  const { segment } = await params;
  const note = await loadNoteOrNull(decodeSegment(segment));

  if (note === null) {
    return { robots: { follow: false, index: false }, title: "微言不存在" };
  }

  return await pageMetadata({
    description: microTitle(note.content, 160),
    path: `/notes/${note.slug}`,
    title: microTitle(note.content, 60),
  });
};

const MicroNotePage = async ({ params }: PageProps) => {
  const { segment } = await params;

  const [note, origin] = await Promise.all([
    loadNote(decodeSegment(segment)),
    siteOrigin(),
  ]);

  const title = microTitle(note.content, 60);
  const description = microTitle(note.content, 160);
  const url = absoluteUrl(origin, `/notes/${note.slug}`);
  const image = socialCardUrl(origin, { description, title });

  const graph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      articleSchema({
        image,
        locale: SITE_LOCALE,
        origin,
        post: {
          category: null,
          description,
          publishedAt: note.publishedAt,
          readingMinutes: null,
          tags: note.tags,
          title,
          updatedAt: null,
        },
        url,
      }),
      breadcrumbSchema({
        items: [
          { name: "首页", url: `${origin}/` },
          { name: "微言", url: `${origin}/notes` },
          { name: title, url },
        ],
      }),
    ],
  };

  return (
    <ContentFrame width="reading">
      <JsonLd data={graph} />
      <Breadcrumbs
        items={[
          { href: "/", label: "首页" },
          { href: "/notes", label: "微言" },
          { label: title },
        ]}
      />
      <MicroEntry
        entry={note}
        footer={<ShareActions label="分享这条微言" title={title} url={url} />}
        heading
        preload
        standalone
      />
    </ContentFrame>
  );
};

export default MicroNotePage;
