import { headers } from "next/headers";
import type { ReactElement } from "react";

import type { JsonLdDocument } from "#src/lib/structured-data.ts";

/**
 * A JSON-LD block.
 *
 * React renders a text child inside a script element as raw script data and escapes the one sequence
 * that could end it (`</script>`), so the graph can be a normal React child instead of an HTML
 * string. JSON-LD is script data, not markup.
 *
 * The nonce comes from this request's headers: script-src applies to JSON-LD blocks too, and each
 * page renders its own graph outside the root layout.
 */
export const JsonLd = async ({
  data,
}: {
  data: JsonLdDocument;
}): Promise<ReactElement> => {
  const requestHeaders = await headers();
  const nonce = requestHeaders.get("x-nonce") ?? undefined;

  return (
    <script nonce={nonce} type="application/ld+json">
      {JSON.stringify(data)}
    </script>
  );
};
