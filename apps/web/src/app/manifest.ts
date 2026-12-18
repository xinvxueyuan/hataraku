import type { MetadataRoute } from "next";

import { describeSite, loadSiteProfile } from "#src/components/site-content.ts";
import { SITE_LOCALE } from "#src/components/site.ts";

/**
 * The installable identity of the site.
 *
 * No theme or background colour is declared: those are token values in the stylesheet, and a
 * manifest cannot read CSS variables. Browser chrome follows the page's `color-scheme` instead of a
 * second, hardcoded palette.
 */
const manifest = async (): Promise<MetadataRoute.Manifest> => {
  const site = describeSite(await loadSiteProfile());

  const shortcutIcon = {
    sizes: "192x192",
    src: "/icons/icon-192.png",
    type: "image/png",
  };

  return {
    description: site.description,
    display: "standalone",
    icons: [
      {
        purpose: "any",
        sizes: "192x192",
        src: "/icons/icon-192.png",
        type: "image/png",
      },
      {
        purpose: "any",
        sizes: "512x512",
        src: "/icons/icon-512.png",
        type: "image/png",
      },
      {
        purpose: "maskable",
        sizes: "512x512",
        src: "/icons/icon-maskable-512.png",
        type: "image/png",
      },
      {
        purpose: "any",
        sizes: "any",
        src: "/icon.svg",
        type: "image/svg+xml",
      },
    ],
    id: "/",
    lang: SITE_LOCALE,
    name: site.title,
    scope: "/",
    short_name: site.name,
    shortcuts: [
      {
        icons: [shortcutIcon],
        name: "写作",
        short_name: "写作",
        url: "/blog",
      },
      {
        icons: [shortcutIcon],
        name: "微言",
        short_name: "微言",
        url: "/notes",
      },
      {
        icons: [shortcutIcon],
        name: "日记",
        short_name: "日记",
        url: "/diary",
      },
      {
        icons: [shortcutIcon],
        name: "搜索",
        short_name: "搜索",
        url: "/search",
      },
    ],
    start_url: "/",
  };
};

export default manifest;
