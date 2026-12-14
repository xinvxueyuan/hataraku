/**
 * Turns a stored media key into the URL a browser can load.
 *
 * Rows carry R2 object keys (`albums/example/1.webp`) because the bucket owns the object name; only
 * the reader needs a URL. The public host is deployment configuration
 * (`NEXT_PUBLIC_MEDIA_BASE_URL`) — the bucket domain is a deployment detail, so no host is baked
 * into the code. An absolute URL stored on a row passes through unchanged; with no configured
 * base, a bare key has no address yet.
 */
const mediaBaseUrl = (): string | null => {
  const configured = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim() ?? "";

  return configured === "" ? null : configured.replace(/\/+$/u, "");
};

/** True when the URL belongs to the configured media host, so Next may optimize it. */
export const isMediaUrl = (url: string): boolean => {
  const base = mediaBaseUrl();

  return base !== null && (url === base || url.startsWith(`${base}/`));
};

/** Absolute URLs and site-relative paths pass through; a bare key joins the configured media host. */
export const assetUrl = (key: string | null | undefined): string | null => {
  if (key === null || key === undefined) {
    return null;
  }

  const value = key.trim();

  if (value === "") {
    return null;
  }

  if (/^(?:https?:)?\/\//u.test(value) || value.startsWith("/")) {
    return value;
  }

  const base = mediaBaseUrl();

  return base === null ? null : `${base}/${value.replace(/^\/+/u, "")}`;
};

/**
 * The absolute form a sitemap needs. `assetUrl` may return a site-relative path (an admin-entered
 * `/uploads/...`) or a protocol-relative URL; both are legal for an `<img>`, but sitemap image
 * entries require a scheme and host.
 */
export const absoluteMediaUrl = (
  origin: string,
  url: string | null
): string | null => {
  if (url === null) {
    return null;
  }

  if (/^https?:\/\//u.test(url)) {
    return url;
  }

  if (url.startsWith("//")) {
    return `https:${url}`;
  }

  return `${origin}${url.startsWith("/") ? url : `/${url}`}`;
};
