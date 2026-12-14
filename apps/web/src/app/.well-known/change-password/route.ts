/**
 * The W3C well-known entry point browsers and password managers use to find a change-password page.
 * A permanent redirect keeps the canonical page in the settings area.
 */
const GET = (request: Request): Response =>
  Response.redirect(new URL("/settings/password", request.url).toString(), 308);

export { GET };
