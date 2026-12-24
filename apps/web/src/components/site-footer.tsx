import Link from "next/link";

import { ApiStatusPill } from "#src/components/api-status-pill.tsx";
import { loadSiteIdentity } from "#src/components/site-content.ts";

const focusRing =
  "rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

const SITE_LINKS = [
  { href: "/", label: "首页" },
  { href: "/blog", label: "写作" },
  { href: "/docs", label: "文档" },
  { href: "/projects", label: "项目" },
  { href: "/authors", label: "作者" },
  { href: "/diary", label: "日记" },
  { href: "/about", label: "关于" },
  { href: "/search", label: "搜索" },
] as const;

/** Route handlers have no page route, so these are plain anchors with no client navigation. */
const FEED_LINKS = [
  { href: "/rss.xml", label: "文章 RSS" },
  { href: "/notes/feed.xml", label: "微言 RSS" },
  { href: "/diary/feed.xml", label: "日记 RSS" },
  { href: "/atom.xml", label: "Atom" },
  { href: "/feed.json", label: "JSON Feed" },
  { href: "/sitemap.xml", label: "Sitemap" },
  { href: "/llms.txt", label: "llms.txt" },
  { href: "/llms-full.txt", label: "llms-full.txt" },
] as const;

export const SiteFooter = async () => {
  const site = await loadSiteIdentity();

  return (
    <footer className="border-border bg-card/60 mt-auto border-t print:hidden">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 text-sm sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,0.7fr)]">
        <div className="flex flex-col gap-2">
          <span className="font-heading text-foreground text-lg font-bold tracking-tight">
            {site.title}
          </span>
          <span className="text-muted-foreground max-w-sm text-xs leading-relaxed">
            {site.description}
          </span>
        </div>

        <nav aria-label="页脚导航">
          <ul className="grid grid-cols-2 gap-x-5 sm:grid-cols-3">
            {SITE_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  className={`${focusRing} text-muted-foreground hover:text-ring flex min-h-11 items-center underline-offset-4 hover:underline md:min-h-9`}
                  href={link.href}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="订阅与机器端点">
          <ul className="grid grid-cols-2 gap-x-5 md:grid-cols-1">
            {FEED_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  className={`${focusRing} text-muted-foreground hover:text-ring flex min-h-11 items-center underline-offset-4 hover:underline md:min-h-9`}
                  href={link.href}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="text-muted-foreground border-border mx-auto flex w-full max-w-6xl flex-wrap items-center gap-3 border-t px-4 py-4 text-xs sm:px-6">
        <span>© {site.name} · 把代码、学习与生活写成可读的记录</span>
        <ApiStatusPill />
      </div>
    </footer>
  );
};
