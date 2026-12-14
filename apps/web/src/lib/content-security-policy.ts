export interface ContentSecurityPolicyOptions {
  development: boolean;
  nonce: string;
  secure: boolean;
  turnstile: boolean;
}

const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

/**
 * The policy for a page response.
 *
 * Every script this app injects carries the request nonce, so `script-src` has no blanket `https:`.
 * Cloudflare's loader stays explicit because the widget creates its challenge inside that origin.
 */
export const contentSecurityPolicy = ({
  development,
  nonce,
  secure,
  turnstile,
}: ContentSecurityPolicyOptions): string => {
  const devScript = development ? " 'unsafe-eval'" : "";
  const devConnect = development ? " http: ws:" : "";
  const devMedia = development ? " http:" : "";
  const turnstileOrigin = turnstile ? ` ${TURNSTILE_ORIGIN}` : "";

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    `script-src 'self' 'nonce-${nonce}'${turnstileOrigin}${devScript}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https:${devMedia}`,
    "font-src 'self' data:",
    `connect-src 'self' https:${devConnect}`,
    `media-src 'self' blob: https:${devMedia}`,
    turnstileOrigin === "" ? "frame-src 'none'" : `frame-src${turnstileOrigin}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    secure ? "upgrade-insecure-requests" : "",
  ]
    .filter(Boolean)
    .join("; ");
};
