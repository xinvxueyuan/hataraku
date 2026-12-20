import Link from "next/link";
import type { ComponentProps } from "react";

const SITE_PATH = /^\/(?![\\/])/u;
const SYNTHETIC_ORIGIN = "https://site.invalid";

/**
 * A root-relative path is handled by the App Router. Everything else keeps the browser's own
 * navigation, including protocol-relative and non-http schemes.
 */
const isSitePath = (href: string): boolean => SITE_PATH.test(href);

const routeHref = (href: string) => {
  const url = new URL(href, SYNTHETIC_ORIGIN);

  return {
    hash: url.hash,
    pathname: url.pathname,
    search: url.search,
  };
};

export interface SiteLinkProps extends Omit<ComponentProps<"a">, "href"> {
  "data-slot"?: string;
  href: string;
}

export const SiteLink = ({ children, href, ...props }: SiteLinkProps) =>
  isSitePath(href) ? (
    <Link href={routeHref(href)} {...props}>
      {children}
    </Link>
  ) : (
    <a href={href} {...props}>
      {children}
    </a>
  );
