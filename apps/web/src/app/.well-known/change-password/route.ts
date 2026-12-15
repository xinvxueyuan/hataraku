import { siteOrigin } from "#src/components/site.ts";

/**
 * The W3C well-known entry point browsers and password managers use to find a change-password page.
 * A permanent redirect keeps the canonical page in the settings area.
 *
 * The target is built from the configured public origin rather than `request.url`: behind the
 * reverse proxy the request URL carries the internal listener, which would send the browser to an
 * unreachable host.
 */
const GET = async (): Promise<Response> => {
  const origin = await siteOrigin();

  return Response.redirect(
    new URL("/settings/password", origin).toString(),
    308
  );
};

export { GET };
