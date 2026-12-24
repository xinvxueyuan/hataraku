import type { DocSearchHit } from "./search-docs.ts";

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

export type SearchEmptyReason =
  | "no-match"
  | "page-exhausted"
  | "query-too-long"
  | "query-too-short";

export interface SearchSummaryData {
  docCount: number;
  siteCount: number;
  total: number;
}

interface SearchSectionDefinition {
  id: string;
  kinds: readonly SearchKind[];
  label: string;
  slot: string;
}

interface SearchSectionView<Hit extends { kind: SearchKind }> {
  hits: readonly Hit[];
  id: string;
  label: string;
  slot: string;
}

export interface SearchView<Hit extends { kind: SearchKind }> {
  docHits: readonly DocSearchHit[];
  emptyReason: SearchEmptyReason | null;
  sections: readonly SearchSectionView<Hit>[];
  summary: SearchSummaryData | null;
}

// Section order is the visible result order; the toolbox section collects its four shelves.
const SEARCH_SECTIONS: readonly SearchSectionDefinition[] = [
  {
    id: "search-authors-heading",
    kinds: ["author"],
    label: "作者",
    slot: "search-authors",
  },
  {
    id: "search-posts-heading",
    kinds: ["post"],
    label: "文章",
    slot: "search-results",
  },
  {
    id: "search-notes-heading",
    kinds: ["note"],
    label: "微言",
    slot: "search-notes",
  },
  {
    id: "search-diary-heading",
    kinds: ["diary"],
    label: "日记",
    slot: "search-diary",
  },
  {
    id: "search-projects-heading",
    kinds: ["project"],
    label: "项目",
    slot: "search-projects",
  },
  {
    id: "search-albums-heading",
    kinds: ["album"],
    label: "相册",
    slot: "search-albums",
  },
  {
    id: "search-changelog-heading",
    kinds: ["changelog"],
    label: "更新日志",
    slot: "search-changelog",
  },
  {
    id: "search-timeline-heading",
    kinds: ["timeline"],
    label: "时间线",
    slot: "search-timeline",
  },
  {
    id: "search-toolbox-heading",
    kinds: ["tool", "device", "skill", "friend"],
    label: "工具箱",
    slot: "search-toolbox",
  },
];

const SHORT_QUERY_MAX_LENGTH = 1;
const LONG_QUERY_MAX_LENGTH = 24;

export const emptySearchReason = (
  query: string,
  total: number
): SearchEmptyReason => {
  if (total > 0) {
    return "page-exhausted";
  }

  if (query.length <= SHORT_QUERY_MAX_LENGTH) {
    return "query-too-short";
  }

  if (query.length > LONG_QUERY_MAX_LENGTH) {
    return "query-too-long";
  }

  return "no-match";
};

export const buildSearchView = <Hit extends { kind: SearchKind }>({
  docHits,
  query,
  result,
}: {
  docHits: readonly DocSearchHit[];
  query: string;
  result: { items: readonly Hit[]; total: number } | null;
}): SearchView<Hit> => {
  const items = result?.items ?? [];

  const sections = SEARCH_SECTIONS.flatMap<SearchSectionView<Hit>>(
    (section) => {
      const hits = items.filter((hit) => section.kinds.includes(hit.kind));

      return hits.length === 0
        ? []
        : [
            {
              hits,
              id: section.id,
              label: section.label,
              slot: section.slot,
            },
          ];
    }
  );

  const emptyReason =
    result !== null && items.length === 0 && docHits.length === 0
      ? emptySearchReason(query, result.total)
      : null;

  const summary =
    result === null
      ? null
      : {
          docCount: docHits.length,
          siteCount: result.total,
          total: result.total + docHits.length,
        };

  return { docHits, emptyReason, sections, summary };
};
