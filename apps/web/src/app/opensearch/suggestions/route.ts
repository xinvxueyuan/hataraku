import { searchDocs } from "#src/lib/search-docs.ts";
import { docs } from "#src/server/docs.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * OpenSearch suggestions for the browser's search field.
 *
 * The array shape is fixed by the OpenSearch 1.1 suggestions format: the echoed query first, then
 * the suggestion strings. Titles are deduplicated because a query can match several rows that share
 * one heading.
 */

export const dynamic = "force-dynamic";

const SUGGESTION_LIMIT = 6;

const GET = async (request: Request): Promise<Response> => {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";

  const headers = {
    "access-control-allow-origin": "*",
    "cache-control": "public, max-age=0, s-maxage=300",
    "content-type": "application/x-suggestions+json; charset=utf-8",
  };

  if (query === "") {
    return Response.json(["", []], { headers });
  }

  const result = await serverCall.search.query({
    page: 1,
    pageSize: SUGGESTION_LIMIT,
    q: query,
  });

  const docTitles = searchDocs(docs, query, SUGGESTION_LIMIT).map(
    (hit) => hit.title
  );

  const suggestions = [
    ...new Set([...docTitles, ...result.items.map((hit) => hit.title)]),
  ].slice(0, SUGGESTION_LIMIT);

  return Response.json([query, suggestions], { headers });
};

export { GET };
