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
import {
  dateFromDay,
  newestDate,
  newestDateByKey,
} from "#src/lib/content-dates.ts";
import {
  filterAvailablePages,
  filterWithPosts,
} from "#src/lib/sitemap-sections.ts";
import type { OptionalSection } from "#src/lib/sitemap-sections.ts";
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
  requires?: OptionalSection;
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
  {
    changeFrequency: "daily",
    path: "/notes",
    priority: 0.8,
    requires: "notes",
  },
  {
    changeFrequency: "weekly",
    path: "/diary",
    priority: 0.7,
    requires: "diary",
  },
  { changeFrequency: "weekly", path: "/projects", priority: 0.8 },
  { changeFrequency: "weekly", path: "/authors", priority: 0.7 },
  { changeFrequency: "weekly", path: "/blog/archive", priority: 0.7 },
  { changeFrequency: "weekly", path: "/albums", priority: 0.7 },
  { changeFrequency: "weekly", path: "/blog/taxonomy", priority: 0.6 },
  { changeFrequency: "weekly", path: "/toolbox", priority: 0.6 },
  {
    changeFrequency: "monthly",
    path: "/toolbox/tools",
    priority: 0.5,
    requires: "tools",
  },
  {
    changeFrequency: "monthly",
    path: "/toolbox/devices",
    priority: 0.5,
    requires: "devices",
  },
  {
    changeFrequency: "monthly",
    path: "/toolbox/skills",
    priority: 0.5,
    requires: "skills",
  },
  {
    changeFrequency: "monthly",
    path: "/toolbox/friends",
    priority: 0.4,
    requires: "friends",
  },
  {
    changeFrequency: "weekly",
    path: "/changelog",
    priority: 0.6,
    requires: "changelog",
  },
  { changeFrequency: "monthly", path: "/docs", priority: 0.6 },
  { changeFrequency: "monthly", path: "/about", priority: 0.7 },
];

const latestDocUpdate = (): Date | null =>
  newestDate(
    docs.map((doc) =>
      doc.updatedAt === undefined ? null : new Date(doc.updatedAt)
    )
  );

const staticEntries = (
  origin: string,
  dates: ReadonlyMap<string, Date | null>,
  pages: readonly StaticPage[]
): MetadataRoute.Sitemap =>
  pages.map((page) => ({
    changeFrequency: page.changeFrequency,
    lastModified: dates.get(page.path) ?? undefined,
    priority: page.priority,
    url: page.path === "/" ? origin : absoluteUrl(origin, page.path),
  }));

const docEntries = (origin: string): MetadataRoute.Sitemap =>
  docs.map((doc) => ({
    changeFrequency: "monthly",
    lastModified:
      (doc.updatedAt === undefined ? null : new Date(doc.updatedAt)) ??
      undefined,
    priority: 0.5,
    url: absoluteUrl(origin, `/docs/${doc.slug}`),
  }));

const postEntries = (
  origin: string,
  posts: readonly SitePost[]
): MetadataRoute.Sitemap =>
  posts.map((post) => {
    const cover = absoluteMediaUrl(origin, assetUrl(post.coverKey));

    return {
      changeFrequency: "monthly",
      images: cover === null ? undefined : [cover],
      lastModified: post.updatedAt ?? post.publishedAt ?? undefined,
      priority: 0.8,
      url: absoluteUrl(origin, contentPath("/blog", post)),
    };
  });

const taxonomyEntries = (
  origin: string,
  taxonomy: Awaited<ReturnType<typeof serverCall.taxonomy.overview>>,
  categoryDates: ReadonlyMap<string, Date>,
  tagDates: ReadonlyMap<string, Date>
): MetadataRoute.Sitemap => {
  const entries: MetadataRoute.Sitemap = [
    ...filterWithPosts(taxonomy.categories).map(
      (category): MetadataRoute.Sitemap[number] => ({
        changeFrequency: "weekly",
        lastModified: categoryDates.get(category.slug) ?? undefined,
        priority: 0.5,
        url: absoluteUrl(
          origin,
          `/blog/taxonomy/category/${encodeURIComponent(category.slug)}`
        ),
      })
    ),
    ...filterWithPosts(taxonomy.tags).map(
      (tag): MetadataRoute.Sitemap[number] => ({
        changeFrequency: "weekly",
        lastModified: tagDates.get(tag.slug) ?? undefined,
        priority: 0.4,
        url: absoluteUrl(
          origin,
          `/blog/taxonomy/tag/${encodeURIComponent(tag.slug)}`
        ),
      })
    ),
  ];

  return entries;
};

const albumEntries = (
  origin: string,
  albums: readonly SiteAlbum[]
): MetadataRoute.Sitemap =>
  albums.map((album) => {
    const cover = absoluteMediaUrl(origin, assetUrl(album.coverKey));

    const lastModified =
      dateFromDay(album.date) ?? album.publishedAt ?? undefined;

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
  posts: readonly SiteMicroPost[]
): MetadataRoute.Sitemap => {
  const tags = new Set(posts.flatMap((post) => post.tags));

  const newestByTag = newestDateByKey(
    posts,
    (post) => post.tags,
    (post) => post.publishedAt
  );

  return [...tags].map((tag) => ({
    changeFrequency: "weekly" as const,
    lastModified: newestByTag.get(tag) ?? undefined,
    priority: 0.4,
    url: absoluteUrl(origin, notesTagPath(tag)),
  }));
};

const microNoteEntries = (
  origin: string,
  posts: readonly SiteMicroPost[]
): MetadataRoute.Sitemap =>
  posts.map((post) => {
    const image = absoluteMediaUrl(
      origin,
      assetUrl(post.imageKeys[0] ?? post.images[0])
    );

    return {
      changeFrequency: "monthly",
      images: image === null ? undefined : [image],
      lastModified: post.publishedAt ?? undefined,
      priority: 0.4,
      url: absoluteUrl(origin, `/notes/${post.slug}`),
    };
  });

const diaryEntries = (
  origin: string,
  entries: readonly SiteDiaryEntry[]
): MetadataRoute.Sitemap =>
  entries.map((entry) => {
    const image = absoluteMediaUrl(
      origin,
      assetUrl(entry.imageKeys[0] ?? entry.images[0])
    );

    const lastModified =
      entry.publishedAt ?? dateFromDay(entry.date) ?? undefined;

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
  projects: readonly SiteProject[]
): MetadataRoute.Sitemap =>
  projects.map((project) => {
    const cover = absoluteMediaUrl(origin, assetUrl(project.coverKey));

    return {
      changeFrequency: "monthly",
      images: cover === null ? undefined : [cover],
      lastModified: project.updatedAt,
      priority: 0.6,
      url: absoluteUrl(origin, `/projects/${project.slug}`),
    };
  });

const sitemap = async (): Promise<MetadataRoute.Sitemap> => {
  const origin = await siteOrigin();
  const authors = await serverCall.authors.list();

  const [
    posts,
    microPosts,
    diary,
    taxonomy,
    albums,
    projects,
    profile,
    changelog,
    tools,
    devices,
    skills,
    friends,
  ] = await Promise.all([
    loadAllPosts(),
    loadAllMicroPosts(),
    loadAllDiaryEntries(),
    serverCall.taxonomy.overview(),
    loadAlbums(),
    loadAllProjects(),
    loadSiteProfile(),
    serverCall.content.changelog.list({ page: 1, pageSize: 1 }),
    serverCall.content.tools.list({ page: 1, pageSize: 1 }),
    serverCall.media.devices.list({ page: 1, pageSize: 1 }),
    serverCall.content.skills.list(),
    serverCall.content.friends.list(),
  ]);

  const available = {
    changelog: changelog.total > 0,
    devices: devices.total > 0,
    diary: diary.length > 0,
    friends: friends.length > 0,
    notes: microPosts.length > 0,
    skills: skills.length > 0,
    tools: tools.total > 0,
  };

  const siteUpdated = profile?.updatedAt ?? null;

  const postDate = newestDate(
    posts.map((post) => post.updatedAt ?? post.publishedAt)
  );

  const notesDate = newestDate(microPosts.map((post) => post.publishedAt));

  const diaryDate = newestDate(
    diary.map((entry) => entry.publishedAt ?? dateFromDay(entry.date))
  );

  const albumDate = newestDate(
    albums.map((album) => dateFromDay(album.date) ?? album.publishedAt)
  );

  const projectDate = newestDate(projects.map((project) => project.updatedAt));
  const docsDate = latestDocUpdate();

  const contentUpdated = newestDate([
    postDate,
    notesDate,
    diaryDate,
    albumDate,
    projectDate,
    docsDate,
    siteUpdated,
  ]);

  const categoryDates = newestDateByKey(
    posts,
    (post) => (post.categorySlug === null ? [] : [post.categorySlug]),
    (post) => post.updatedAt ?? post.publishedAt
  );

  const tagDates = newestDateByKey(
    posts,
    (post) => post.tags,
    (post) => post.updatedAt ?? post.publishedAt
  );

  const staticDates = new Map<string, Date | null>([
    ["/", contentUpdated],
    ["/blog", postDate],
    ["/notes", notesDate],
    ["/diary", diaryDate],
    ["/projects", projectDate],
    ["/blog/archive", postDate],
    ["/albums", albumDate],
    ["/blog/taxonomy", postDate],
    ["/docs", docsDate],
    ["/about", siteUpdated],
  ]);

  return [
    ...staticEntries(
      origin,
      staticDates,
      filterAvailablePages(STATIC_PAGES, available)
    ),
    ...docEntries(origin),
    ...authors.map((author) => ({
      changeFrequency: "weekly" as const,
      priority: 0.6,
      url: absoluteUrl(origin, `/authors/${author.slug}`),
    })),
    ...postEntries(origin, posts),
    ...microNoteEntries(origin, microPosts),
    ...diaryEntries(origin, diary),
    ...microTagEntries(origin, microPosts),
    ...taxonomyEntries(origin, taxonomy, categoryDates, tagDates),
    ...albumEntries(origin, albums),
    ...projectEntries(origin, projects),
  ];
};

export default sitemap;
