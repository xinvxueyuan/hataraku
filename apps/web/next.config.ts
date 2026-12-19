import { fileURLToPath } from "node:url";

import type { NextConfig } from "next";

const mediaPattern = (): {
  hostname: string;
  pathname: string;
  protocol: "http" | "https";
} | null => {
  const configured = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim() ?? "";

  if (configured === "") {
    return null;
  }

  try {
    const url = new URL(configured);

    return {
      hostname: url.hostname,
      pathname: "/**",
      protocol: url.protocol === "http:" ? "http" : "https",
    };
  } catch {
    return null;
  }
};

/**
 * Baseline browser protections for every response.
 *
 * The API server sets its own headers through Hono's `secureHeaders`; these cover the pages Next
 * renders, which Caddy and the CDN pass through. The per-request CSP lives in `src/proxy.ts` because
 * it needs a nonce and, for analytics, deployment configuration.
 */
const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "Origin-Agent-Cluster", value: "?1" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
  },
  { key: "X-DNS-Prefetch-Control", value: "on" },
] as const;

const assetCache = "public, max-age=604800, stale-while-revalidate=2592000";

const discoveryCache =
  "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400";

const media = mediaPattern();

const nextConfig: NextConfig = {
  agentRules: false,
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  experimental: { agentUpgrade: false },
  headers: () => [
    { headers: [...securityHeaders], source: "/(.*)" },
    {
      headers: [{ key: "Cache-Control", value: assetCache }],
      source: "/icons/:path*",
    },
    {
      headers: [{ key: "Cache-Control", value: assetCache }],
      source: "/icon.svg",
    },
    {
      headers: [{ key: "Cache-Control", value: assetCache }],
      source: "/apple-icon.png",
    },
    {
      headers: [{ key: "Cache-Control", value: assetCache }],
      source: "/favicon.ico",
    },
    {
      headers: [{ key: "Cache-Control", value: assetCache }],
      source: "/images/:path*",
    },
    {
      headers: [{ key: "Cache-Control", value: discoveryCache }],
      source: "/manifest.webmanifest",
    },
    {
      headers: [{ key: "Cache-Control", value: discoveryCache }],
      source: "/sitemap.xml",
    },
    {
      headers: [{ key: "Cache-Control", value: discoveryCache }],
      source: "/robots.txt",
    },
    {
      headers: [
        { key: "Content-Type", value: "text/plain; charset=utf-8" },
        { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
      ],
      source: "/REVISION",
    },
  ],
  images: media === null ? undefined : { remotePatterns: [media] },
  output: "standalone",
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  poweredByHeader: false,
  reactCompiler: true,
  rewrites: () => [
    {
      destination: "/icon.svg",
      source: "/favicon.ico",
    },
  ],
  skipTrailingSlashRedirect: true,
  transpilePackages: ["@hataraku/components", "@hataraku/ui"],
  typedRoutes: true,
};

export default nextConfig;
