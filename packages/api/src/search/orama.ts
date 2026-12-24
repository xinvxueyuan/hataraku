import { count as countDocuments, create, insert, search } from "@orama/orama";
import type { DefaultTokenizer } from "@orama/orama";
import { stopwords } from "@orama/stopwords/mandarin";
import { and, eq, sql } from "drizzle-orm";

import type { Database } from "@hataraku/db";
import {
  authorProfiles,
  postAuthors,
  userRoles,
} from "@hataraku/db/schema/authors";
import {
  changelogEntries,
  friends,
  microPosts,
  projects,
  skills,
  tools,
} from "@hataraku/db/schema/content";
import { albumPhotos, albums, devices } from "@hataraku/db/schema/media";
import { diaryEntries, timelineEntries } from "@hataraku/db/schema/pages";
import { posts } from "@hataraku/db/schema/posts";
import { postTags, tags } from "@hataraku/db/schema/taxonomy";

import { markdownToPlainText } from "#src/search/plain-text.ts";

/**
 * Search runs on an in-process Orama index; Postgres stays the source of truth.
 *
 * The index is rebuilt from posts, micro notes, projects, albums, changelog entries and the four
 * toolbox shelves when a cheap fingerprint changes. Posts and projects carry updated_at; the other
 * tables hash their searchable text, so an edit that keeps the row count still rebuilds the index.
 */
const MAX_QUERY_LENGTH = 256;

/** Field weights: the title should win over a body mention, then the summary and tags. */
const SEARCH_PROPERTIES = [
  "title",
  "description",
  "bodyText",
  "tags",
  "category",
  "content",
] as const;

const BOOST = {
  bodyText: 1,
  category: 1,
  content: 1,
  description: 2,
  tags: 2,
  title: 5,
} as const;

/**
 * Deterministic tokeniser for mixed Chinese and Latin text.
 *
 * Orama's mandarin tokeniser is context dependent: the query 限流 segments to [限, 流], while a
 * document containing 限流区域 segments to [限流, 区域]. Prefix matching only looks forward from a
 * token's first character, so the query token 流 can never match inside 限流 — measured: the Nginx
 * article that contains 限流 three times was not returned at all. A tokeniser that cannot disagree
 * with itself fixes that: each Han run becomes its characters plus its adjacent bigrams, and each
 * non-Han run is split into lowercased words. 限流 then asks for 限, 流 and 限流; the document
 * holds all three. Latin prefixes still work through Orama's radix tree (goo finds google).
 *
 * Cost: every CJK run doubles its token count (chars + bigrams), which is why the index build is
 * measured in the H41 report. The mandarin dictionary's word knowledge is given up in exchange for
 * query/index consistency; phrase precision is preserved by the bigrams.
 */
const CJK_RUN = /(?<han>\p{Script=Han}+)|(?<other>[^\p{Script=Han}]+)/gu;
const WORD_SEPARATOR = /[^\p{L}\p{N}]+/u;

/** Grapheme granularity keeps a Han character whole even outside the BMP. */
const graphemes = new Intl.Segmenter("zh-CN", { granularity: "grapheme" });

const tokenizeText = (input: string): string[] => {
  const tokens: string[] = [];

  for (const match of input.toLowerCase().matchAll(CJK_RUN)) {
    const han = match.groups?.han ?? "";
    const other = match.groups?.other ?? "";

    if (han !== "") {
      const chars = [...graphemes.segment(han)].map((part) => part.segment);

      for (const char of chars) {
        tokens.push(char);
      }

      for (let index = 0; index < chars.length - 1; index += 1) {
        const first = chars[index];
        const second = chars[index + 1];

        if (first !== undefined && second !== undefined) {
          tokens.push(first + second);
        }
      }

      continue;
    }

    if (other !== "") {
      for (const word of other.split(WORD_SEPARATOR)) {
        if (word !== "") {
          tokens.push(word);
        }
      }
    }
  }

  return [...new Set(tokens.filter((token) => !stopwords.includes(token)))];
};

const tokenizer: DefaultTokenizer = {
  allowDuplicates: false,
  language: "mandarin",
  normalizationCache: new Map<string, string>(),
  normalizeToken: (_prop, token) => (stopwords.includes(token) ? "" : token),
  stemmerSkipProperties: new Set<string>(),
  stopWords: stopwords,
  tokenize: (input) => tokenizeText(input),
  tokenizeSkipProperties: new Set<string>(),
};

/**
 * Searchable fields. content repeats every other field: it lets a query's tokens be found when they
 * come from different properties (the title and the body) without asking Orama to join fields; it
 * carries weight 1 and only exists for that recall guard.
 */
const searchSchema = {
  albumId: "number",
  bodyText: "string",
  category: "string",
  content: "string",
  description: "string",
  id: "string",
  kind: "string",
  postId: "number",
  publishedAt: "number",
  readingMinutes: "number",
  slug: "string",
  slugOnly: "boolean",
  tags: "string[]",
  title: "string",
} as const;

type SearchDatabase = ReturnType<typeof create<typeof searchSchema>>;

type SearchKind =
  | "album"
  | "author"
  | "changelog"
  | "device"
  | "diary"
  | "friend"
  | "note"
  | "post"
  | "project"
  | "skill"
  | "timeline"
  | "tool";

interface SearchDocument {
  albumId: number;
  bodyText: string;
  category: string;
  content: string;
  description: string;
  id: string;
  kind: string;
  postId: number;
  publishedAt: number;
  readingMinutes: number;
  slug: string;
  slugOnly: boolean;
  tags: string[];
  title: string;
}

interface CachedIndex {
  database: SearchDatabase;
  /** Every token the document contributed; the router's AND filter is applied against this list. */
  tokensById: Map<string, string[]>;
  signature: string;
}

const cache = new WeakMap<Database, CachedIndex>();
const pending = new WeakMap<Database, Promise<CachedIndex>>();

/** The fingerprint that decides whether the in-memory index is still current. */
const contentSignature = async (db: Database): Promise<string> => {
  const [[postRow], [noteRow], [projectRow]] = await Promise.all([
    db
      .select({
        count: sql<number>`count(*)::int`,
        newest: sql<string | null>`max(${posts.updatedAt})::text`,
      })
      .from(posts)
      .where(and(eq(posts.published, true), eq(posts.draft, false))),
    db
      .select({
        count: sql<number>`count(*)::int`,
        // Micro posts have no updated_at column, so hash the searchable text instead: an edit that
        // keeps the row count must still rebuild the index.
        newest: sql<string | null>`md5(coalesce(string_agg(
          concat(
            ${microPosts.id},
            ${microPosts.content},
            array_to_string(${microPosts.tags}, ','),
            coalesce(${microPosts.music}::text, '')
          ),
          '|' order by ${microPosts.id}
        ), ''))`,
      })
      .from(microPosts)
      .where(eq(microPosts.published, true)),
    db
      .select({
        count: sql<number>`count(*)::int`,
        newest: sql<string | null>`max(${projects.updatedAt})::text`,
      })
      .from(projects)
      .where(eq(projects.published, true)),
  ]);

  return [
    `${postRow?.count ?? 0}:${postRow?.newest ?? ""}`,
    `${noteRow?.count ?? 0}:${noteRow?.newest ?? ""}`,
    `${projectRow?.count ?? 0}:${projectRow?.newest ?? ""}`,
  ].join("|");
};

/** Every toolbox row hashes its searchable text, since only the timestamp columns are immutable. */
const toolboxSignature = async (db: Database): Promise<string> => {
  const [[toolRow], [deviceRow], [skillRow], [friendRow]] = await Promise.all([
    db
      .select({
        count: sql<number>`count(*)::int`,
        newest: sql<string | null>`md5(coalesce(string_agg(
          concat(
            ${tools.id},
            ${tools.name},
            ${tools.category},
            coalesce(${tools.description}, ''),
            array_to_string(${tools.tags}, ','),
            coalesce(${tools.link}, '')
          ),
          '|' order by ${tools.id}
        ), ''))`,
      })
      .from(tools)
      .where(eq(tools.published, true)),
    db
      .select({
        count: sql<number>`count(*)::int`,
        newest: sql<string | null>`md5(coalesce(string_agg(
          concat(
            ${devices.id},
            ${devices.name},
            coalesce(${devices.brand}, ''),
            ${devices.category},
            ${devices.status},
            coalesce(${devices.description}, ''),
            array_to_string(${devices.tags}, ','),
            coalesce(${devices.specs}::text, ''),
            coalesce(${devices.link}, '')
          ),
          '|' order by ${devices.id}
        ), ''))`,
      })
      .from(devices)
      .where(eq(devices.published, true)),
    db
      .select({
        count: sql<number>`count(*)::int`,
        newest: sql<string | null>`md5(coalesce(string_agg(
          concat(
            ${skills.id},
            ${skills.name},
            ${skills.category},
            coalesce(${skills.description}, ''),
            coalesce(${skills.levelLabel}, ''),
            ${skills.level}::text,
            coalesce(${skills.iconKey}, '')
          ),
          '|' order by ${skills.id}
        ), ''))`,
      })
      .from(skills),
    db
      .select({
        count: sql<number>`count(*)::int`,
        newest: sql<string | null>`md5(coalesce(string_agg(
          concat(
            ${friends.id},
            ${friends.name},
            coalesce(${friends.description}, ''),
            array_to_string(${friends.tags}, ','),
            ${friends.url},
            coalesce(${friends.avatarKey}, ''),
            coalesce(${friends.avatarUrl}, '')
          ),
          '|' order by ${friends.id}
        ), ''))`,
      })
      .from(friends)
      .where(eq(friends.published, true)),
  ]);

  return [
    `${toolRow?.count ?? 0}:${toolRow?.newest ?? ""}`,
    `${deviceRow?.count ?? 0}:${deviceRow?.newest ?? ""}`,
    `${skillRow?.count ?? 0}:${skillRow?.newest ?? ""}`,
    `${friendRow?.count ?? 0}:${friendRow?.newest ?? ""}`,
  ].join("|");
};

/** Albums and releases also hash their searchable text; neither table has an updated_at column. */
const editionsSignature = async (db: Database): Promise<string> => {
  const [[albumRow], [releaseRow], [photoRow], [timelineRow]] =
    await Promise.all([
      db
        .select({
          count: sql<number>`count(*)::int`,
          newest: sql<string | null>`md5(coalesce(string_agg(
          concat(
            ${albums.id},
            ${albums.title},
            coalesce(${albums.slug}, ''),
            coalesce(${albums.description}, ''),
            array_to_string(${albums.tags}, ','),
            coalesce(${albums.date}::text, '')
          ),
          '|' order by ${albums.id}
        ), ''))`,
        })
        .from(albums)
        .where(eq(albums.published, true)),
      db
        .select({
          count: sql<number>`count(*)::int`,
          newest: sql<string | null>`md5(coalesce(string_agg(
          concat(
            ${changelogEntries.id},
            ${changelogEntries.version},
            coalesce(${changelogEntries.title}, ''),
            array_to_string(${changelogEntries.changes}, ','),
            coalesce(${changelogEntries.bodyMd}, ''),
            ${changelogEntries.slug},
            coalesce(${changelogEntries.releasedAt}::text, '')
          ),
          '|' order by ${changelogEntries.id}
        ), ''))`,
        })
        .from(changelogEntries),
      db
        .select({
          count: sql<number>`count(*)::int`,
          newest: sql<string | null>`md5(coalesce(string_agg(
          concat(
            ${albumPhotos.id},
            ${albumPhotos.albumId},
            coalesce(${albumPhotos.title}, ''),
            coalesce(${albumPhotos.description}, '')
          ),
          '|' order by ${albumPhotos.id}
        ), ''))`,
        })
        .from(albumPhotos)
        .innerJoin(albums, eq(albums.id, albumPhotos.albumId))
        .where(eq(albums.published, true)),
      db
        .select({
          count: sql<number>`count(*)::int`,
          newest: sql<string | null>`md5(coalesce(string_agg(
            concat(
              ${timelineEntries.id},
              ${timelineEntries.title},
              coalesce(${timelineEntries.description}, ''),
              ${timelineEntries.category},
              coalesce(${timelineEntries.date}::text, ''),
              coalesce(${timelineEntries.link}, '')
            ),
            '|' order by ${timelineEntries.id}
          ), ''))`,
        })
        .from(timelineEntries)
        .where(eq(timelineEntries.published, true)),
    ]);

  return [
    `${albumRow?.count ?? 0}:${albumRow?.newest ?? ""}`,
    `${releaseRow?.count ?? 0}:${releaseRow?.newest ?? ""}`,
    `${photoRow?.count ?? 0}:${photoRow?.newest ?? ""}`,
    `${timelineRow?.count ?? 0}:${timelineRow?.newest ?? ""}`,
  ].join("|");
};

/** Diary entries hash their full searchable text, like the other edition-style tables. */
const diarySignature = async (db: Database): Promise<string> => {
  const [row] = await db
    .select({
      count: sql<number>`count(*)::int`,
      newest: sql<string | null>`md5(coalesce(string_agg(
        concat(
          ${diaryEntries.id},
          coalesce(${diaryEntries.title}, ''),
          ${diaryEntries.content},
          coalesce(${diaryEntries.date}::text, ''),
          array_to_string(${diaryEntries.tags}, ','),
          coalesce(${diaryEntries.mood}, ''),
          coalesce(${diaryEntries.weather}, ''),
          coalesce(${diaryEntries.location}, '')
        ),
        '|' order by ${diaryEntries.id}
      ), ''))`,
    })
    .from(diaryEntries)
    .where(eq(diaryEntries.published, true));

  return `${row?.count ?? 0}:${row?.newest ?? ""}`;
};

const signatureOf = async (db: Database): Promise<string> => {
  const [content, editions, toolbox, diary, [authors]] = await Promise.all([
    contentSignature(db),
    editionsSignature(db),
    toolboxSignature(db),
    diarySignature(db),
    db
      .select({
        hash: sql<string>`md5(coalesce(string_agg(concat(
      ${authorProfiles.userId}, ${authorProfiles.slug}, ${authorProfiles.displayName},
      ${authorProfiles.bio}, ${authorProfiles.status}, ${userRoles.role}
    ), '|' order by ${authorProfiles.userId}), ''))`,
      })
      .from(authorProfiles)
      .innerJoin(userRoles, eq(userRoles.userId, authorProfiles.userId)),
  ]);

  return `${content}|${editions}|${toolbox}|${diary}|${authors?.hash ?? ""}`;
};

const tagsByPost = async (db: Database): Promise<Map<number, string[]>> => {
  const rows = await db
    .select({ postId: postTags.postId, slug: tags.slug })
    .from(postTags)
    .innerJoin(tags, eq(tags.id, postTags.tagId));

  const byPost = new Map<number, string[]>();

  for (const row of rows) {
    const list = byPost.get(row.postId) ?? [];

    list.push(row.slug);
    byPost.set(row.postId, list);
  }

  for (const list of byPost.values()) {
    list.sort();
  }

  return byPost;
};

const tokensOf = (document: SearchDocument): string[] => [
  ...new Set([
    ...tokenizeText(document.title),
    ...tokenizeText(document.description),
    ...tokenizeText(document.bodyText),
    ...document.tags.flatMap((tag) => tokenizeText(tag)),
    ...tokenizeText(document.category),
    ...tokenizeText(document.content),
  ]),
];

/**
 * Builds the index from scratch. Exported for tests and timing: the router only reaches it through
 * indexFor, and a caller holding the returned database must treat it as read-only.
 */
const SEARCH_TITLE_LENGTH = 80;

/** A micro post's content is its title; keep the result row to one readable line. */
const noteTitle = (content: string): string => {
  const plain = content.replaceAll(/\s+/gu, " ").trim();

  if (plain === "") {
    return "微言";
  }

  return plain.length > SEARCH_TITLE_LENGTH
    ? `${plain.slice(0, SEARCH_TITLE_LENGTH)}…`
    : plain;
};

export const createSearchIndex = async (
  db: Database
): Promise<{
  database: SearchDatabase;
  documentCount: number;
  tokensById: Map<string, string[]>;
}> => {
  const [
    authorRows,
    bylineRows,
    postRows,
    noteRows,
    projectRows,
    albumRows,
    albumPhotoRows,
    changelogRows,
    timelineRows,
    diaryRows,
    toolRows,
    deviceRows,
    skillRows,
    friendRows,
  ] = await Promise.all([
    db
      .select({
        bio: authorProfiles.bio,
        name: authorProfiles.displayName,
        slug: authorProfiles.slug,
        userId: authorProfiles.userId,
      })
      .from(authorProfiles)
      .innerJoin(userRoles, eq(userRoles.userId, authorProfiles.userId))
      .where(
        and(
          eq(authorProfiles.status, "active"),
          sql`${userRoles.role} <> 'reader'`
        )
      ),
    db
      .select({ postId: postAuthors.postId, userId: postAuthors.userId })
      .from(postAuthors),
    db
      .select({
        bodyMd: posts.bodyMd,
        categorySlug: posts.categorySlug,
        description: posts.description,
        id: posts.id,
        publishedAt: posts.publishedAt,
        readingMinutes: posts.readingMinutes,
        slug: posts.slug,
        slugOnly: posts.slugOnly,
        title: posts.title,
      })
      .from(posts)
      .where(and(eq(posts.published, true), eq(posts.draft, false))),
    db
      .select({
        content: microPosts.content,
        id: microPosts.id,
        music: microPosts.music,
        publishedAt: microPosts.publishedAt,
        slug: microPosts.slug,
        tags: microPosts.tags,
      })
      .from(microPosts)
      .where(eq(microPosts.published, true)),
    db
      .select({
        bodyMd: projects.bodyMd,
        description: projects.description,
        id: projects.id,
        publishedAt: projects.publishedAt,
        slug: projects.slug,
        tags: projects.tags,
        title: projects.title,
      })
      .from(projects)
      .where(eq(projects.published, true)),
    db
      .select({
        createdAt: albums.createdAt,
        date: albums.date,
        description: albums.description,
        id: albums.id,
        publishedAt: albums.publishedAt,
        slug: albums.slug,
        slugOnly: albums.slugOnly,
        tags: albums.tags,
        title: albums.title,
      })
      .from(albums)
      .where(eq(albums.published, true)),
    db
      .select({
        albumId: albumPhotos.albumId,
        description: albumPhotos.description,
        title: albumPhotos.title,
      })
      .from(albumPhotos)
      .innerJoin(albums, eq(albums.id, albumPhotos.albumId))
      .where(eq(albums.published, true)),
    db
      .select({
        bodyMd: changelogEntries.bodyMd,
        changes: changelogEntries.changes,
        createdAt: changelogEntries.createdAt,
        id: changelogEntries.id,
        releasedAt: changelogEntries.releasedAt,
        slug: changelogEntries.slug,
        title: changelogEntries.title,
        version: changelogEntries.version,
      })
      .from(changelogEntries),
    db
      .select({
        category: timelineEntries.category,
        createdAt: timelineEntries.createdAt,
        date: timelineEntries.date,
        description: timelineEntries.description,
        id: timelineEntries.id,
        link: timelineEntries.link,
        slug: timelineEntries.slug,
        title: timelineEntries.title,
      })
      .from(timelineEntries)
      .where(eq(timelineEntries.published, true)),
    db
      .select({
        content: diaryEntries.content,
        createdAt: diaryEntries.createdAt,
        date: diaryEntries.date,
        id: diaryEntries.id,
        imageKeys: diaryEntries.imageKeys,
        location: diaryEntries.location,
        mood: diaryEntries.mood,
        publishedAt: diaryEntries.publishedAt,
        slug: diaryEntries.slug,
        tags: diaryEntries.tags,
        title: diaryEntries.title,
        weather: diaryEntries.weather,
      })
      .from(diaryEntries)
      .where(eq(diaryEntries.published, true)),
    db
      .select({
        category: tools.category,
        createdAt: tools.createdAt,
        description: tools.description,
        id: tools.id,
        link: tools.link,
        name: tools.name,
        slug: tools.slug,
        tags: tools.tags,
      })
      .from(tools)
      .where(eq(tools.published, true)),
    db
      .select({
        brand: devices.brand,
        category: devices.category,
        createdAt: devices.createdAt,
        description: devices.description,
        id: devices.id,
        link: devices.link,
        name: devices.name,
        slug: devices.slug,
        specs: devices.specs,
        status: devices.status,
        tags: devices.tags,
      })
      .from(devices)
      .where(eq(devices.published, true)),
    db
      .select({
        category: skills.category,
        createdAt: skills.createdAt,
        description: skills.description,
        iconKey: skills.iconKey,
        id: skills.id,
        level: skills.level,
        levelLabel: skills.levelLabel,
        name: skills.name,
        slug: skills.slug,
      })
      .from(skills),
    db
      .select({
        createdAt: friends.createdAt,
        description: friends.description,
        id: friends.id,
        name: friends.name,
        slug: friends.slug,
        tags: friends.tags,
        url: friends.url,
      })
      .from(friends)
      .where(eq(friends.published, true)),
  ]);

  const postTagsByPost = await tagsByPost(db);

  const authorNames = new Map(
    authorRows.map((author) => [author.userId, author.name])
  );

  const namesByPost = new Map<number, string[]>();

  for (const byline of bylineRows) {
    const name = authorNames.get(byline.userId);

    if (name !== undefined) {
      namesByPost.set(byline.postId, [
        ...(namesByPost.get(byline.postId) ?? []),
        name,
      ]);
    }
  }

  const photoTextByAlbum = new Map<number, string[]>();

  for (const photo of albumPhotoRows) {
    const text = [photo.title, photo.description]
      .filter((part) => part !== null && part !== "")
      .join(" ");

    if (text === "") {
      continue;
    }

    const list = photoTextByAlbum.get(photo.albumId) ?? [];

    list.push(text);
    photoTextByAlbum.set(photo.albumId, list);
  }

  const documents: SearchDocument[] = [
    ...authorRows.map((author): SearchDocument => ({
      albumId: 0,
      bodyText: author.bio ?? "",
      category: "",
      content: [author.name, author.bio ?? ""].join(" "),
      description: author.bio ?? "",
      id: `author:${author.userId}`,
      kind: "author",
      postId: 0,
      publishedAt: 0,
      readingMinutes: 0,
      slug: author.slug,
      slugOnly: false,
      tags: [],
      title: author.name,
    })),
    ...postRows.map((row): SearchDocument => {
      const tagsOfRow = postTagsByPost.get(row.id) ?? [];
      const bodyText = markdownToPlainText(row.bodyMd ?? "");
      const { title } = row;

      return {
        albumId: 0,
        bodyText,
        category: row.categorySlug ?? "",
        content: [
          title,
          row.description ?? "",
          bodyText,
          tagsOfRow.join(" "),
          row.categorySlug ?? "",
          ...(namesByPost.get(row.id) ?? []),
        ].join(" "),
        description: row.description ?? "",
        id: String(row.id),
        kind: "post",
        postId: row.id,
        publishedAt: row.publishedAt?.getTime() ?? 0,
        readingMinutes: row.readingMinutes ?? 0,
        slug: row.slug ?? "",
        slugOnly: row.slugOnly,
        tags: tagsOfRow,
        title,
      };
    }),
    ...noteRows.map((row): SearchDocument => {
      const title = noteTitle(row.content);

      const musicText =
        row.music === null
          ? ""
          : [row.music.track, row.music.artist, row.music.album]
              .filter((part) => part !== undefined && part !== "")
              .join(" ");

      const bodyText = [row.content, musicText]
        .filter((part) => part !== "")
        .join(" ");

      return {
        albumId: 0,
        bodyText,
        category: "",
        content: [title, bodyText, row.tags.join(" ")].join(" "),
        description: "",
        id: row.id,
        kind: "note",
        postId: 0,
        publishedAt: row.publishedAt?.getTime() ?? 0,
        readingMinutes: 0,
        slug: row.slug,
        slugOnly: false,
        tags: row.tags,
        title,
      };
    }),
    ...projectRows.map((row): SearchDocument => {
      const bodyText = markdownToPlainText(row.bodyMd ?? "");

      return {
        albumId: 0,
        bodyText,
        category: "",
        content: [
          row.title,
          row.description ?? "",
          bodyText,
          row.tags.join(" "),
        ].join(" "),
        description: row.description ?? "",
        id: row.id,
        kind: "project",
        postId: 0,
        publishedAt: row.publishedAt?.getTime() ?? 0,
        readingMinutes: 0,
        slug: row.slug,
        slugOnly: false,
        tags: row.tags,
        title: row.title,
      };
    }),
    ...albumRows.map((row): SearchDocument => {
      const bodyText = [
        row.description ?? "",
        row.tags.join(" "),
        row.date ?? "",
        photoTextByAlbum.get(row.id)?.join(" ") ?? "",
      ]
        .join(" ")
        .trim();

      return {
        albumId: row.id,
        bodyText,
        category: "",
        content: [row.title, bodyText].join(" "),
        description: row.description ?? "",
        id: `album-${String(row.id)}`,
        kind: "album",
        postId: 0,
        publishedAt: (row.publishedAt ?? row.createdAt).getTime(),
        readingMinutes: 0,
        slug: row.slug ?? "",
        slugOnly: row.slugOnly,
        tags: row.tags,
        title: row.title,
      };
    }),
    ...changelogRows.map((row): SearchDocument => {
      const bodyText = [
        row.changes.join(" "),
        markdownToPlainText(row.bodyMd ?? ""),
      ]
        .join(" ")
        .trim();

      const title = row.title ?? row.version;

      const publishedAt =
        row.releasedAt === null
          ? row.createdAt
          : new Date(`${row.releasedAt}T00:00:00.000Z`);

      return {
        albumId: 0,
        bodyText,
        category: "",
        content: [title, row.version, bodyText].join(" "),
        description: row.title === null ? "" : row.version,
        id: row.id,
        kind: "changelog",
        postId: 0,
        publishedAt: publishedAt.getTime(),
        readingMinutes: 0,
        slug: row.slug,
        slugOnly: false,
        tags: [],
        title,
      };
    }),
    ...timelineRows.map((row): SearchDocument => {
      const bodyText = [row.description ?? "", row.category, row.link ?? ""]
        .join(" ")
        .trim();

      const publishedAt =
        row.date === null
          ? row.createdAt
          : new Date(`${row.date}T00:00:00.000Z`);

      return {
        albumId: 0,
        bodyText,
        category: row.category,
        content: [row.title, bodyText].join(" "),
        description: row.description ?? "",
        id: row.id,
        kind: "timeline",
        postId: 0,
        publishedAt: publishedAt.getTime(),
        readingMinutes: 0,
        slug: row.slug,
        slugOnly: false,
        tags: [],
        title: row.title,
      };
    }),
    ...diaryRows.map((row): SearchDocument => {
      const preview = noteTitle(row.content);

      const bodyText = [
        row.content,
        row.tags.join(" "),
        row.mood ?? "",
        row.weather ?? "",
        row.location ?? "",
      ]
        .filter((part) => part !== "")
        .join(" ");

      const publishedAt =
        row.publishedAt ??
        (row.date === null
          ? row.createdAt
          : new Date(`${row.date}T00:00:00.000Z`));

      return {
        albumId: 0,
        bodyText,
        category: "",
        content: [row.title ?? preview, preview, bodyText].join(" "),
        description: row.title === null ? "" : preview,
        id: row.id,
        kind: "diary",
        postId: 0,
        publishedAt: publishedAt.getTime(),
        readingMinutes: 0,
        slug: row.slug,
        slugOnly: false,
        tags: row.tags,
        title: row.title ?? preview,
      };
    }),
    ...toolRows.map((row): SearchDocument => {
      const bodyText = [
        row.description ?? "",
        row.tags.join(" "),
        row.link ?? "",
      ]
        .join(" ")
        .trim();

      return {
        albumId: 0,
        bodyText,
        category: row.category,
        content: [row.name, row.category, bodyText].join(" "),
        description: row.description ?? "",
        id: row.id,
        kind: "tool",
        postId: 0,
        publishedAt: row.createdAt.getTime(),
        readingMinutes: 0,
        slug: row.slug,
        slugOnly: false,
        tags: row.tags,
        title: row.name,
      };
    }),
    ...deviceRows.map((row): SearchDocument => {
      const specsText = Object.entries(row.specs ?? {})
        .map(([name, value]) => `${name} ${value}`)
        .join(" ");

      const bodyText = [
        row.brand ?? "",
        row.status,
        specsText,
        row.tags.join(" "),
        row.link ?? "",
      ]
        .join(" ")
        .trim();

      return {
        albumId: 0,
        bodyText,
        category: row.category,
        content: [row.name, row.category, bodyText].join(" "),
        description: row.description ?? "",
        id: row.id,
        kind: "device",
        postId: 0,
        publishedAt: row.createdAt.getTime(),
        readingMinutes: 0,
        slug: row.slug,
        slugOnly: false,
        tags: row.tags,
        title: row.name,
      };
    }),
    ...skillRows.map((row): SearchDocument => {
      const level = row.levelLabel ?? `${row.level}/100`;

      const bodyText = [row.description ?? "", level, row.iconKey ?? ""]
        .join(" ")
        .trim();

      return {
        albumId: 0,
        bodyText,
        category: row.category,
        content: [row.name, row.category, bodyText].join(" "),
        description: row.description ?? "",
        id: row.id,
        kind: "skill",
        postId: 0,
        publishedAt: row.createdAt.getTime(),
        readingMinutes: 0,
        slug: row.slug,
        slugOnly: false,
        tags: [],
        title: row.name,
      };
    }),
    ...friendRows.map((row): SearchDocument => {
      const bodyText = [row.description ?? "", row.tags.join(" "), row.url]
        .join(" ")
        .trim();

      return {
        albumId: 0,
        bodyText,
        category: "",
        content: [row.name, bodyText].join(" "),
        description: row.description ?? "",
        id: row.id,
        kind: "friend",
        postId: 0,
        publishedAt: row.createdAt.getTime(),
        readingMinutes: 0,
        slug: row.slug,
        slugOnly: false,
        tags: row.tags,
        title: row.name,
      };
    }),
  ];

  const database = create({ components: { tokenizer }, schema: searchSchema });
  const tokensById = new Map<string, string[]>();

  await Promise.all(
    documents.map(async (document) => {
      tokensById.set(document.id, tokensOf(document));
      await insert(database, document);
    })
  );

  return { database, documentCount: documents.length, tokensById };
};

/** The current index for this database, rebuilt only when the fingerprint moved. */
const indexFor = async (db: Database, depth = 0): Promise<CachedIndex> => {
  const signature = await signatureOf(db);
  const cached = cache.get(db);

  if (cached !== undefined && cached.signature === signature) {
    return cached;
  }

  const building = pending.get(db);

  if (building !== undefined) {
    const built = await building;

    if (built.signature === signature || depth >= 2) {
      return built;
    }

    return await indexFor(db, depth + 1);
  }

  const started = (async (): Promise<CachedIndex> => {
    try {
      const result = await createSearchIndex(db);

      const entry: CachedIndex = {
        database: result.database,
        signature,
        tokensById: result.tokensById,
      };

      cache.set(db, entry);

      return entry;
    } finally {
      pending.delete(db);
    }
  })();

  pending.set(db, started);

  const entry = await started;

  if (entry.signature !== signature && depth < 2) {
    return await indexFor(db, depth + 1);
  }

  return entry;
};

interface SearchHit {
  albumId: number | null;
  categorySlug: string | null;
  description: string | null;
  id: string;
  kind: SearchKind;
  postId: number | null;
  publishedAt: Date | null;
  rank: number;
  readingMinutes: number | null;
  slug: string | null;
  slugOnly: boolean;
  tags: string[];
  /** Body evidence for a hit whose title and summary do not contain the query; null otherwise. */
  snippet: SearchSnippet | null;
  title: string;
}

interface SearchSnippetMatch {
  length: number;
  start: number;
}

interface SearchSnippet {
  matches: SearchSnippetMatch[];
  text: string;
}

export interface SearchResult {
  items: SearchHit[];
  query: string;
  total: number;
}

/** Context on each side of the first hit, in characters; widened to whole Latin words below. */
const SNIPPET_RADIUS = 48;
const SNIPPET_LIMIT = 200;
const LATIN_WORD_CHAR = /[\p{Script=Latin}\p{N}]/u;

/** Keeps a slice from ending inside a surrogate pair (Han characters outside the BMP). */
const codePointStart = (text: string, index: number): number => {
  if (index <= 0) {
    return 0;
  }

  if (index >= text.length) {
    return text.length;
  }

  const code = text.codePointAt(index);

  return code !== undefined && code >= 0xdc_00 && code <= 0xdf_ff
    ? index - 1
    : index;
};

const codePointEnd = (text: string, index: number): number => {
  if (index <= 0) {
    return 0;
  }

  if (index >= text.length) {
    return text.length;
  }

  const code = text.codePointAt(index - 1);

  return code !== undefined &&
    (code > 0xff_ff || (code >= 0xd8_00 && code <= 0xdb_ff))
    ? index - 1
    : index;
};

/**
 * Widens an excerpt boundary to a whole Latin word, within a small overshoot budget.
 *
 * Chinese runs are deliberately left alone: every Han character is its own unit, so walking the
 * boundary across a CJK run would grow the excerpt to the start of the paragraph.
 */
const widenStart = (text: string, start: number, floor: number): number => {
  let next = start;

  while (
    next > floor &&
    LATIN_WORD_CHAR.test(text[next - 1] ?? "") &&
    LATIN_WORD_CHAR.test(text[next] ?? "")
  ) {
    next -= 1;
  }

  return next;
};

const widenEnd = (text: string, end: number, ceiling: number): number => {
  let next = end;

  while (
    next < ceiling &&
    LATIN_WORD_CHAR.test(text[next - 1] ?? "") &&
    LATIN_WORD_CHAR.test(text[next] ?? "")
  ) {
    next += 1;
  }

  return next;
};

const matchesOf = (
  text: string,
  tokens: readonly string[]
): SearchSnippetMatch[] => {
  const haystack = text.toLowerCase();
  const ranges: SearchSnippetMatch[] = [];

  for (const token of tokens) {
    if (token === "") {
      continue;
    }

    let from = 0;

    while (from < haystack.length) {
      const at = haystack.indexOf(token, from);

      if (at === -1) {
        break;
      }

      ranges.push({ length: token.length, start: at });
      from = at + Math.max(token.length, 1);
    }
  }

  const merged: SearchSnippetMatch[] = [];

  for (const range of ranges.toSorted(
    (left, right) => left.start - right.start
  )) {
    const last = merged.at(-1);

    if (last !== undefined && range.start <= last.start + last.length) {
      last.length = Math.max(
        last.length,
        range.start + range.length - last.start
      );
    } else {
      merged.push({ ...range });
    }
  }

  return merged;
};

/**
 * Builds a one-line body excerpt around the first query hit.
 *
 * Only called for hits whose title and summary do not contain a query token, which is exactly the
 * case the result page looks unexplained. The returned text is plain (no markup) and the ranges
 * let the React highlighter mark the evidence without re-tokenising on the client.
 */
const buildSnippet = (
  body: string,
  query: string,
  tokens: readonly string[]
): SearchSnippet | null => {
  const text = body;

  if (text === "") {
    return null;
  }

  const haystack = text.toLowerCase();
  const needle = query.toLowerCase();
  let hit = haystack.indexOf(needle);
  let hitLength = needle.length;

  if (hit === -1) {
    for (const token of tokens.toSorted(
      (left, right) => right.length - left.length
    )) {
      const at = haystack.indexOf(token);

      if (at !== -1) {
        hit = at;
        hitLength = token.length;
        break;
      }
    }
  }

  if (hit === -1) {
    return null;
  }

  const floor = Math.max(0, hit - SNIPPET_RADIUS - 24);
  const ceiling = Math.min(text.length, hit + hitLength + SNIPPET_RADIUS + 24);

  const start = widenStart(
    text,
    codePointStart(text, Math.max(0, hit - SNIPPET_RADIUS)),
    floor
  );

  let end = widenEnd(
    text,
    codePointEnd(text, Math.min(text.length, hit + hitLength + SNIPPET_RADIUS)),
    ceiling
  );

  if (end - start > SNIPPET_LIMIT) {
    end = codePointEnd(text, start + SNIPPET_LIMIT);
  }

  const snippetText = `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;

  return {
    matches: matchesOf(snippetText, tokens),
    text: snippetText,
  };
};

const titleOrSummaryHasToken = (
  document: SearchDocument,
  tokens: readonly string[]
): boolean => {
  const haystack = `${document.title} ${document.description}`.toLowerCase();

  return tokens.some((token) => haystack.includes(token));
};

const isSearchKind = (value: string): value is SearchKind =>
  value === "album" ||
  value === "author" ||
  value === "changelog" ||
  value === "device" ||
  value === "diary" ||
  value === "friend" ||
  value === "note" ||
  value === "post" ||
  value === "project" ||
  value === "skill" ||
  value === "timeline" ||
  value === "tool";

const kindOf = (value: string): SearchKind => {
  if (!isSearchKind(value)) {
    throw new Error(`Unknown search kind: ${value}`);
  }

  return value;
};

const toHit = (
  document: SearchDocument,
  score: number,
  snippet: SearchSnippet | null
): SearchHit => ({
  albumId: document.albumId === 0 ? null : document.albumId,
  categorySlug: document.category === "" ? null : document.category,
  description: document.description === "" ? null : document.description,
  id: document.id,
  kind: kindOf(document.kind),
  postId: document.postId === 0 ? null : document.postId,
  publishedAt:
    document.publishedAt === 0 ? null : new Date(document.publishedAt),
  rank: score,
  readingMinutes:
    document.readingMinutes === 0 ? null : document.readingMinutes,
  slug: document.slug === "" ? null : document.slug,
  slugOnly: document.slugOnly,
  snippet,
  tags: document.tags,
  title: document.title,
});

/**
 * Relevance first: exact phrase evidence, then Orama's BM25 score. Publish time is only the
 * tie-breaker when both are equal — a close but different score stays relevance-ordered.
 */
const compareRanked = (
  left: { exact: number; hit: { document: SearchDocument; score: number } },
  right: { exact: number; hit: { document: SearchDocument; score: number } }
): number => {
  if (right.exact !== left.exact) {
    return right.exact - left.exact;
  }

  if (right.hit.score !== left.hit.score) {
    return right.hit.score - left.hit.score;
  }

  return right.hit.document.publishedAt - left.hit.document.publishedAt;
};

const countOccurrences = (haystack: string, needle: string): number => {
  if (needle === "") {
    return 0;
  }

  let count = 0;
  let index = haystack.indexOf(needle);

  while (index !== -1) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }

  return count;
};

/**
 * A literal-match rerank on top of BM25. The tokeniser indexes single characters as well as
 * bigrams, so 限流 matches every document holding 限 and 流 separately; a document containing the
 * phrase itself should win. Title occurrences weigh most, then the summary, then the body.
 */
const exactScore = (document: SearchDocument, needle: string): number =>
  countOccurrences(document.title.toLowerCase(), needle) * 100 +
  countOccurrences(document.description.toLowerCase(), needle) * 10 +
  countOccurrences(document.bodyText.toLowerCase(), needle);

/**
 * Runs one query across every indexed content kind.
 *
 * Orama's own threshold filter cannot express this AND with prefixes: it counts matched words per
 * property, so a token that prefixes two indexed words (限 matching 限 and 限流) counts twice and
 * the document is dropped even though every token matched. The router therefore asks Orama for the
 * union (threshold 1) and applies the AND itself: every query token must be a prefix of some token
 * the document contributed. That is also the precision gate — 不存在的词xyz asks for 不存, 存在,
 * 在的, 的词 and xyz, which no document contains together.
 *
 * Pagination is ours because the ranking is: a literal phrase match outranks a token match, equal
 * scores fall back to publishedAt, and Orama cannot be told that second key without sorting the
 * whole match list anyway.
 */
export const searchSite = async (
  db: Database,
  input: { page: number; pageSize: number; q: string }
): Promise<SearchResult> => {
  const query = input.q.trim().slice(0, MAX_QUERY_LENGTH);

  if (query === "") {
    return { items: [], query: "", total: 0 };
  }

  const queryTokens = tokenizeText(query);

  if (queryTokens.length === 0) {
    return { items: [], query, total: 0 };
  }

  const index = await indexFor(db);

  const result = await search(index.database, {
    boost: { ...BOOST },
    limit: countDocuments(index.database),
    properties: [...SEARCH_PROPERTIES],
    term: query,
    threshold: 1,
  });

  const matches = result.hits.filter((hit) => {
    const documentTokens = index.tokensById.get(hit.document.id);

    if (documentTokens === undefined) {
      return false;
    }

    return queryTokens.every((queryToken) =>
      documentTokens.some((token) => token.startsWith(queryToken))
    );
  });

  if (matches.length === 0) {
    return { items: [], query, total: 0 };
  }

  const needle = query.toLowerCase();

  const ranked = matches
    .map((hit) => ({ exact: exactScore(hit.document, needle), hit }))
    .toSorted(compareRanked);

  const start = (input.page - 1) * input.pageSize;

  return {
    items: ranked.slice(start, start + input.pageSize).map((entry) => {
      const { document } = entry.hit;

      // The excerpt exists to answer "why did this match?"; when the visible title or summary
      // already carries a query token, the reader has the evidence and another line would repeat it.
      const snippet = titleOrSummaryHasToken(document, queryTokens)
        ? null
        : buildSnippet(document.bodyText, query, queryTokens);

      return toHit(document, entry.hit.score, snippet);
    }),
    query,
    total: ranked.length,
  };
};
