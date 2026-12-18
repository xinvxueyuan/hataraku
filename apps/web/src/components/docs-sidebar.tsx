"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useDisclosure } from "@hataraku/components/use-disclosure";
import { ChevronDown, Menu } from "@hataraku/ui/icons";

import { baFocusRing } from "#src/components/ba-focus.ts";
import { docsBySection } from "#src/components/docs-nav.ts";
import type { DocLink } from "#src/components/docs-nav.ts";

/**
 * The docs navigation.
 *
 * Groups follow the frontmatter `section` (docs without one land in "入门") and entries within a
 * group follow `order`, so the sidebar is predictable without a second index file. The mobile
 * drawer reuses `useDisclosure`: outside click, Escape, route change and link selection close it
 * through the same state the header menus use.
 */
const currentSlug = (pathname: string): string | null =>
  pathname.startsWith("/docs/")
    ? decodeURIComponent(pathname.slice("/docs/".length))
    : null;

const SidebarNav = ({
  groups,
  label,
  onNavigate,
  pathname,
}: {
  groups: [string, DocLink[]][];
  label: string;
  onNavigate?: () => void;
  pathname: string;
}) => {
  const active = currentSlug(pathname);

  return (
    <nav aria-label={label} className="flex flex-col gap-6 text-sm">
      {groups.map(([section, items]) => (
        <div className="flex flex-col gap-2" key={section}>
          <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
            {section}
          </p>
          <ul className="flex flex-col gap-0.5">
            {items.map((doc) => (
              <li key={doc.slug}>
                <Link
                  aria-current={active === doc.slug ? "page" : undefined}
                  className={`${baFocusRing} flex min-h-11 items-center rounded-lg px-2 py-1.5 transition-colors lg:block lg:min-h-0 ${
                    active === doc.slug
                      ? "bg-accent text-accent-foreground shadow-ba-control font-medium"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  }`}
                  href={`/docs/${doc.slug}`}
                  onClick={onNavigate}
                >
                  {doc.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
};

const MobileDrawer = ({ docs }: { docs: readonly DocLink[] }) => {
  const pathname = usePathname();
  const { close, detailsRef, onToggle } = useDisclosure();

  return (
    <details className="relative" onToggle={onToggle} ref={detailsRef}>
      <summary
        className={`${baFocusRing} border-border bg-card text-foreground shadow-ba-control inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border px-3 py-1.5 text-sm [&::-webkit-details-marker]:hidden`}
      >
        <Menu aria-hidden="true" className="size-4" />
        文档目录
        <ChevronDown aria-hidden="true" className="size-3.5" />
      </summary>
      <div className="disclosure-panel bg-popover text-popover-foreground border-border shadow-ba absolute top-full left-0 z-30 mt-2 max-h-[calc(100dvh-var(--toc-panel-top,7.25rem)-1rem)] w-64 max-w-full overflow-y-auto rounded-xl border p-3">
        <SidebarNav
          groups={docsBySection(docs)}
          label="文档目录（移动）"
          onNavigate={close}
          pathname={pathname}
        />
      </div>
    </details>
  );
};

/** Mobile drawer; keyed by path so a new route starts it closed. */
export const DocsMobileNav = ({ docs }: { docs: readonly DocLink[] }) => {
  const pathname = usePathname();

  return (
    <div className="lg:hidden">
      <MobileDrawer docs={docs} key={pathname} />
    </div>
  );
};

/** Desktop sidebar. */
export const DocsSidebar = ({ docs }: { docs: readonly DocLink[] }) => {
  const pathname = usePathname();

  return (
    <SidebarNav
      groups={docsBySection(docs)}
      label="文档目录"
      pathname={pathname}
    />
  );
};
