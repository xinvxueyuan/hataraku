import type { MetadataRoute } from "next";

import { absoluteMediaUrl, assetUrl } from "#src/components/asset-url.ts";
import { contentPath, notesTagPath } from "#src/components/content-path.ts";
import {
  loadAlbums,
  loadAllDiaryEntries,
  loadAllMicroPosts,
  loadAllPosts,
  loadAllProjects,
  loadSiteProfile,
} from "#src/components/site-content.ts";
import type {
  SiteAlbum,
  SiteDiaryEntry,
  SiteMicroPost,
  SitePost,
  SiteProject,
} from "#src/components/site-content.ts";
import { absoluteUrl, siteOrigin } from "#src/components/site.ts";
import { docs } from "#src/server/docs.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * Every URL a crawler should know: the fixed pages, every repository doc, every published article,
 * both article taxonomy kinds, every micro note and tag, and each album.
 *
 * `force-dynamic` is deliberate. The default would render this once at build time, and a build does
 * not have the API server — the sitemap would either fail the build or freeze whatever existed when
 * it ran. Rendering per request keeps it in step with the database, and the response is small.
 */

export const dynamic = "force-dynamic";

type ChangeFrequency = MetadataRoute.Sitemap[number]["changeFrequency"];

interface StaticPage {
  changeFrequency: ChangeFrequency;
  path: string;
  priority: number;
}

/**
 * Login, todos, settings and search are utility routes, not indexable content.
 *
 * List pages appear once, without `?page=` variants: their canonical URL drops the query, so a
 * paged copy is the same page to a crawler, and an unbounded set of page numbers is not a sitemap.
 */
const STATIC_PAGES: StaticPage[] = [
  { changeFrequency: "daily", path: "/", priority: 1 },
  { changeFrequency: "daily", path: "/blog", priority: 0.9 },
  { changeFrequency: "daily", path: "/notes", priority: 0.8 },
  { changeFrequency: "weekly", path: "/diary", priority: 0.7 },
  { changeFrequency: "weekly", path: "/projects", priority: 0.8 },
  { changeFrequency: "weekly", path: "/blog/archive", priority: 0.7 },
  { changeFrequency: "weekly", path: "/albums", priority: 0.7 },
  { changeFrequency: "weekly", path: "/blog/taxonomy", priority: 0.6 },
  { changeFrequency: "weekly", path: "/toolbox", priority: 0.6 },
  { changeFrequency: "monthly", path: "/toolbox/tools", priority: 0.5 },
  { changeFrequency: "monthly", path: "/toolbox/devices", priority: 0.5 },
  { changeFrequency: "monthly", path: "/toolbox/skills", priority: 0.5 },
  { changeFrequency: "monthly", path: "/toolbox/friends", priority: 0.4 },
  { changeFrequency: "weekly", path: "/changelog", priority: 0.6 },
  { changeFrequency: "monthly", path: "/docs", priority: 0.6 },
  { changeFrequency: "monthly", path: "/about", priority: 0.7 },
];

const latestDocUpdate = (): Date | null => {
  let docsUpdated: Date | null = null;

  for (const doc of docs) {
    if (doc.updatedAt === undefined) {
      continue;
    }

    const updated = new Date(doc.updatedAt);

    if (docsUpdated === null || updated.getTime() > docsUpdated.getTime()) {
      docsUpdated = updated;
    }
  }

  return docsUpdated;
};

const staticEntries = (
  origin: string,
  siteUpdated: Date
): MetadataRoute.Sitemap => {
  const docsUpdated = latestDocUpdate();

  return STATIC_PAGES.map((page) => ({
    changeFrequency: page.changeFrequency,
    lastModified:
      page.path === "/docs" ? (docsUpdated ?? siteUpdated) : siteUpdated,
    priority: page.priority,
    url: absoluteUrl(origin, page.path),
  }));
};

const docEntries = (origin: string, siteUpdated: Date): MetadataRoute.Sitemap =>
  docs.map((doc) => ({
    changeFrequency: "monthly",
    lastModified:
      doc.updatedAt === undefined ? siteUpdated : new Date(doc.updatedAt),
    priority: 0.5,
    url: absoluteUrl(origin, `/docs/${doc.slug}`),
  }));

const postEntries = (
  origin: string,
  posts: readonly SitePost[],
  siteUpdated: Date
): MetadataRoute.Sitemap =>
  posts.map((post) => {
    const cover = absoluteMediaUrl(origin, assetUrl(post.coverKey));

    return {
      changeFrequency: "monthly",
      images: cover === null ? undefined : [cover],
      lastModified: post.updatedAt ?? post.publishedAt ?? siteUpdated,
      priority: 0.8,
      url: absoluteUrl(origin, contentPath("/blog", post)),
    };
  });

const taxonomyEntries = (
  origin: string,
  taxonomy: Awaited<ReturnType<typeof serverCall.taxonomy.overview>>,
  siteUpdated: Date
): MetadataRoute.Sitemap => {
  const entries: MetadataRoute.Sitemap = [
    ...taxonomy.categories.map((category): MetadataRoute.Sitemap[number] => ({
      changeFrequency: "weekly",
      lastModified: siteUpdated,
      priority: 0.5,
      url: absoluteUrl(origin, `/blog/taxonomy/category/${category.slug}`),
    })),
    ...taxonomy.tags.map((tag): MetadataRoute.Sitemap[number] => ({
      changeFrequency: "weekly",
      lastModified: siteUpdated,
      priority: 0.4,
      url: absoluteUrl(origin, `/blog/taxonomy/tag/${tag.slug}`),
    })),
  ];

  return entries;
};

const albumEntries = (
  origin: string,
  albums: readonly SiteAlbum[],
  siteUpdated: Date
): MetadataRoute.Sitemap =>
  albums.map((album) => {
    const cover = absoluteMediaUrl(origin, assetUrl(album.coverKey));

    const lastModified =
      album.date === null
        ? (album.publishedAt ?? siteUpdated)
        : new Date(`${album.date}T00:00:00+08:00`);

    return {
      changeFrequency: "monthly",
      images: cover === null ? undefined : [cover],
      lastModified,
      priority: 0.5,
      url: absoluteUrl(origin, contentPath("/albums", album)),
    };
  });

const microTagEntries = (
  origin: string,
  posts: readonly SiteMicroPost[],
  siteUpdated: Date
): MetadataRoute.Sitemap => {
  const newestByTag = new Map<string, Date | null>();

  for (const post of posts) {
    for (const tag of post.tags) {
      const current = newestByTag.get(tag);
      const stamp = post.publishedAt;

      if (
        !newestByTag.has(tag) ||
        (stamp !== null &&
          (current === null || current === undefined
            ? true
            : stamp.getTime() > current.getTime()))
      ) {
        newestByTag.set(tag, stamp);
      }
    }
  }

  return [...newestByTag].map(([tag, stamp]) => ({
    changeFrequency: "weekly" as const,
    lastModified: stamp ?? siteUpdated,
    priority: 0.4,
    url: absoluteUrl(origin, notesTagPath(tag)),
  }));
};

const microNoteEntries = (
  origin: string,
  posts: readonly SiteMicroPost[],
  siteUpdated: Date
): MetadataRoute.Sitemap =>
  posts.map((post) => {
    const image = absoluteMediaUrl(
      origin,
      assetUrl(post.imageKeys[0] ?? post.images[0])
    );

    return {
      changeFrequency: "monthly",
      images: image === null ? undefined : [image],
      lastModified: post.publishedAt ?? siteUpdated,
      priority: 0.4,
      url: absoluteUrl(origin, `/notes/${post.slug}`),
    };
  });

const diaryEntries = (
  origin: string,
  entries: readonly SiteDiaryEntry[],
  siteUpdated: Date
): MetadataRoute.Sitemap =>
  entries.map((entry) => {
    const image = absoluteMediaUrl(
      origin,
      assetUrl(entry.imageKeys[0] ?? entry.images[0])
    );

    const lastModified =
      entry.publishedAt ??
      (entry.date === null
        ? siteUpdated
        : new Date(`${entry.date}T00:00:00+08:00`));

    return {
      changeFrequency: "monthly",
      images: image === null ? undefined : [image],
      lastModified,
      priority: 0.4,
      url: absoluteUrl(origin, `/diary/${entry.slug}`),
    };
  });

const projectEntries = (
  origin: string,
  projects: readonly SiteProject[],
  siteUpdated: Date
): MetadataRoute.Sitemap =>
  projects.map((project) => {
    const cover = absoluteMediaUrl(origin, assetUrl(project.coverKey));

    return {
      changeFrequency: "monthly",
      images: cover === null ? undefined : [cover],
      lastModified: project.updatedAt ?? project.publishedAt ?? siteUpdated,
      priority: 0.6,
      url: absoluteUrl(origin, `/projects/${project.slug}`),
    };
  });

const sitemap = async (): Promise<MetadataRoute.Sitemap> => {
  const origin = await siteOrigin();

  const [posts, microPosts, diary, taxonomy, albums, projects, profile] =
    await Promise.all([
      loadAllPosts(),
      loadAllMicroPosts(),
      loadAllDiaryEntries(),
      serverCall.taxonomy.overview(),
      loadAlbums(),
      loadAllProjects(),
      loadSiteProfile(),
    ]);

  const siteUpdated = profile?.updatedAt ?? new Date();

  return [
    ...staticEntries(origin, siteUpdated),
    ...docEntries(origin, siteUpdated),
    ...postEntries(origin, posts, siteUpdated),
    ...microNoteEntries(origin, microPosts, siteUpdated),
    ...diaryEntries(origin, diary, siteUpdated),
    ...microTagEntries(origin, microPosts, siteUpdated),
    ...taxonomyEntries(origin, taxonomy, siteUpdated),
    ...albumEntries(origin, albums, siteUpdated),
    ...projectEntries(origin, projects, siteUpdated),
  ];
};

export default sitemap;
