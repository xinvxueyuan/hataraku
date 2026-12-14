import { test } from "@e2e-dev/web";
import { expect } from "e2e";

import { e2eBaseURL } from "../support/server.ts";

const INTERNAL_ORIGIN = new URL(e2eBaseURL).origin;

interface InternalLink {
  fragment: string | null;
  path: string;
}

const decodeFragment = (hash: string): string | null => {
  if (hash === "") {
    return null;
  }

  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return hash.slice(1);
  }
};

const internalLink = (
  href: string | undefined,
  currentPath: string
): InternalLink | null => {
  const decoded = href?.replaceAll("&amp;", "&");

  if (decoded === undefined || decoded === "") {
    return null;
  }

  let url: URL;

  try {
    url = new URL(decoded, `${INTERNAL_ORIGIN}${currentPath}`);
  } catch {
    return null;
  }

  if (url.origin !== INTERNAL_ORIGIN) {
    return null;
  }

  const fragment = decodeFragment(url.hash);
  url.hash = "";
  const next = `${url.pathname}${url.search}`;

  if (
    next.startsWith("/_next/") ||
    next.startsWith("/api/") ||
    next.startsWith("/rpc/")
  ) {
    return null;
  }

  return { fragment, path: next };
};

test("every internal link and fragment resolves", async () => {
  const queue = ["/"];
  const seen = new Set<string>();
  const broken: { path: string; status?: number; error?: string }[] = [];
  const anchors = new Map<string, Set<string>>();
  const fragments: { from: string; fragment: string; path: string }[] = [];

  /* oxlint-disable no-await-in-loop -- following the crawl frontier is sequential by design */
  while (queue.length > 0 && seen.size < 120) {
    const path = queue.shift();

    if (path === undefined || seen.has(path)) {
      continue;
    }

    seen.add(path);

    let response: Response;

    try {
      response = await fetch(`${INTERNAL_ORIGIN}${path}`, {
        redirect: "follow",
      });
    } catch (error) {
      broken.push({ error: String(error), path });
      continue;
    }

    if (!response.ok) {
      broken.push({ path, status: response.status });
      continue;
    }

    if (!(response.headers.get("content-type") ?? "").includes("text/html")) {
      continue;
    }

    const html = await response.text();

    const ids = new Set(
      [...html.matchAll(/id="(?<id>[^"]+)"/gu)].flatMap((match) => {
        const id = match.groups?.id?.replaceAll("&amp;", "&");

        return id === undefined ? [] : [id];
      })
    );

    anchors.set(path, ids);

    for (const match of html.matchAll(/href="(?<href>[^"]+)"/gu)) {
      const link = internalLink(match.groups?.href, path);

      if (link === null) {
        continue;
      }

      if (link.fragment !== null) {
        fragments.push({
          fragment: link.fragment,
          from: path,
          path: link.path,
        });
      }

      if (!seen.has(link.path)) {
        queue.push(link.path);
      }
    }
  }
  /* oxlint-enable no-await-in-loop */

  const brokenFragments = fragments.filter(({ fragment, path }) => {
    const ids = anchors.get(path);

    return ids !== undefined && !ids.has(fragment);
  });

  expect({ broken, brokenFragments }).toEqual({
    broken: [],
    brokenFragments: [],
  });
});
