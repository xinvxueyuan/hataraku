import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { contentSecurityPolicy } from "#src/lib/content-security-policy.ts";

const isDevelopment = process.env.NODE_ENV === "development";

/**
 * Exposes the request path to the server settings layout. A layout cannot read the pathname
 * directly, and the shared shell must know where to redirect an unauthenticated visitor. It also
 * creates the per-request nonce Next puts on its inline bootstrap scripts.
 */
export const proxy = (request: NextRequest) => {
  const { pathname } = request.nextUrl;

  if (pathname === "/api" || pathname.startsWith("/api/")) {
    if (pathname.length > 1 && pathname.endsWith("/")) {
      const url = request.nextUrl.clone();

      url.pathname = pathname.replace(/\/+$/u, "");

      return NextResponse.rewrite(url);
    }

    return NextResponse.next();
  }

  if (pathname !== "/" && pathname.endsWith("/")) {
    const lastSegment = pathname.slice(0, -1).split("/").at(-1) ?? "";

    if (!lastSegment.includes(".")) {
      const url = request.nextUrl.clone();

      url.pathname = pathname.replace(/\/+$/u, "");

      return NextResponse.redirect(url, 308);
    }
  }

  const nonce = btoa(crypto.randomUUID());

  const secure =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";

  const policy = contentSecurityPolicy({
    development: isDevelopment,
    nonce,
    secure,
    turnstile: (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "") !== "",
  });

  const headers = new Headers(request.headers);
  headers.set("x-pathname", request.nextUrl.pathname);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);

  return response;
};

export const config = {
  matcher:
    "/((?!rpc|turnstile|_next|icons|favicon\\.ico|icon\\.svg|apple-icon\\.png|manifest\\.webmanifest|sitemap\\.xml|robots\\.txt|rss\\.xml|atom\\.xml|feed\\.json|llms\\.txt|llms-full\\.txt|opensearch|\\.well-known/).*)",
};
