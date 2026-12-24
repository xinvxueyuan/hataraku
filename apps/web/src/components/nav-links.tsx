"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Disclosure,
  useDisclosureClose,
} from "@hataraku/components/disclosure";
import { ChevronDown, Menu } from "@hataraku/ui/icons";

import { focusRing } from "#src/components/focus-ring.ts";
import { ModeToggle } from "#src/components/mode-toggle.tsx";
import { UserMenu } from "#src/components/user-menu.tsx";

/**
 * The site's main navigation.
 *
 * Active state is derived from the pathname rather than passed in, so a link and its
 * `aria-current="page"` cannot disagree. Desktop keeps five top-level items and folds the
 * browsing directories (微言 / 日记 / 更新日志 / 工具箱 / 归档 / 分类) into a "更多" disclosure; the
 * mobile panel lists every destination flat, because a disclosure inside a disclosure is worse than
 * a longer list.
 *
 * Both disclosures use the shared `Disclosure` panel, so outside-click, route change, Escape and a
 * link activation all close through the same contract instead of separate patches per panel.
 */

interface NavItem {
  href: Route;
  isActive: (pathname: string) => boolean;
  label: string;
}

const isSection = (prefix: string) => (pathname: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

const HOME: NavItem = {
  href: "/",
  isActive: (pathname) => pathname === "/",
  label: "首页",
};

const WRITING: NavItem = {
  href: "/blog",
  // Archive and taxonomy are their own destinations inside the "更多" group; marking Writing as
  // current there would leave two items claiming the same page.
  isActive: (pathname) =>
    isSection("/blog")(pathname) &&
    !isSection("/blog/archive")(pathname) &&
    !isSection("/blog/taxonomy")(pathname),
  label: "写作",
};

const DOCS: NavItem = {
  href: "/docs",
  isActive: isSection("/docs"),
  label: "文档",
};

const AUTHORS: NavItem = {
  href: "/authors",
  isActive: isSection("/authors"),
  label: "作者",
};

const NOTES: NavItem = {
  href: "/notes",
  isActive: isSection("/notes"),
  label: "微言",
};

const DIARY: NavItem = {
  href: "/diary",
  isActive: isSection("/diary"),
  label: "日记",
};

const PROJECTS: NavItem = {
  href: "/projects",
  isActive: isSection("/projects"),
  label: "项目",
};

const ALBUMS: NavItem = {
  href: "/albums",
  isActive: isSection("/albums"),
  label: "相册",
};

const CHANGELOG: NavItem = {
  href: "/changelog",
  isActive: isSection("/changelog"),
  label: "更新日志",
};

const ABOUT: NavItem = {
  href: "/about",
  isActive: (pathname) => pathname === "/about",
  label: "关于",
};

const SEARCH: NavItem = {
  href: "/search",
  isActive: isSection("/search"),
  label: "搜索",
};

/** Directories that are worth their own page but not worth a top-level slot on the bar. */
const BROWSE: NavItem[] = [
  DOCS,
  ALBUMS,
  NOTES,
  DIARY,
  CHANGELOG,
  { href: "/toolbox", isActive: isSection("/toolbox"), label: "工具箱" },
  {
    href: "/blog/archive",
    isActive: isSection("/blog/archive"),
    label: "归档",
  },
  {
    href: "/blog/taxonomy",
    isActive: isSection("/blog/taxonomy"),
    label: "分类",
  },
];

const BAR_LINKS = [HOME, WRITING, PROJECTS, AUTHORS, ABOUT, SEARCH];

/** Number of bar links shown before the "更多" disclosure. */
const BAR_BREAK = 5;

const MENU_LINKS = [...BAR_LINKS, ...BROWSE];

const linkClass = (active: boolean, isBar: boolean): string =>
  [
    focusRing,
    "rounded-lg font-medium transition-colors",
    isBar ? "block px-3 py-1.5" : "flex min-h-11 items-center px-3",
    active
      ? "bg-accent text-accent-foreground shadow-control"
      : "text-muted-foreground hover:text-foreground hover:bg-accent/60",
  ].join(" ");

const activeItem = (links: NavItem[], pathname: string): NavItem | undefined =>
  links.find((link) => link.isActive(pathname));

const NavLink = ({
  active,
  isBar,
  item,
  onNavigate,
}: {
  active: boolean;
  isBar: boolean;
  item: NavItem;
  onNavigate?: () => void;
}) => (
  <li>
    <Link
      aria-current={active ? "page" : undefined}
      className={linkClass(active, isBar)}
      href={item.href}
      onClick={onNavigate}
    >
      {item.label}
    </Link>
  </li>
);

const MoreMenuLinks = ({ currentPath }: { currentPath: string }) => {
  const close = useDisclosureClose();

  return (
    <ul className="flex flex-col gap-1 text-sm">
      {BROWSE.map((link) => (
        <li key={link.href}>
          <Link
            aria-current={link.isActive(currentPath) ? "page" : undefined}
            className={linkClass(link.isActive(currentPath), false)}
            href={link.href}
            onClick={close}
          >
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
};

const MoreMenu = ({ currentPath }: { currentPath: string }) => {
  const groupIsActive = activeItem(BROWSE, currentPath) !== undefined;

  return (
    <Disclosure
      align="left"
      panelClassName="max-h-[calc(100dvh-4rem)] w-40 max-w-[calc(100vw-2rem)] p-2"
      resetKey={currentPath}
      summary={
        <>
          更多
          <ChevronDown aria-hidden="true" className="size-3.5" />
        </>
      }
      summaryClassName={[
        "flex items-center gap-1 px-3 py-1.5 font-medium",
        groupIsActive
          ? "bg-accent text-accent-foreground shadow-control"
          : "text-muted-foreground hover:text-foreground hover:bg-accent/60",
      ].join(" ")}
    >
      <MoreMenuLinks currentPath={currentPath} />
    </Disclosure>
  );
};

export const NavLinks = ({
  label = "主导航",
  onNavigate,
  variant = "bar",
}: {
  label?: string;
  onNavigate?: () => void;
  variant?: "bar" | "menu";
}) => {
  const pathname = usePathname();
  const isBar = variant === "bar";
  const links = isBar ? BAR_LINKS : MENU_LINKS;
  const before = isBar ? links.slice(0, BAR_BREAK) : links;
  const after = isBar ? links.slice(BAR_BREAK) : [];

  return (
    <nav aria-label={label}>
      <ul
        className={
          isBar
            ? "flex items-center gap-1 text-sm"
            : "flex flex-col gap-1 text-sm"
        }
      >
        {before.map((link) => (
          <NavLink
            active={link.isActive(pathname)}
            isBar={isBar}
            item={link}
            key={link.href}
            onNavigate={onNavigate}
          />
        ))}
        {isBar ? (
          <li>
            <MoreMenu currentPath={pathname} />
          </li>
        ) : null}
        {after.map((link) => (
          <NavLink
            active={link.isActive(pathname)}
            isBar={isBar}
            item={link}
            key={link.href}
            onNavigate={onNavigate}
          />
        ))}
      </ul>
    </nav>
  );
};

const MobileMenuPanel = ({
  isAdmin,
  user,
}: {
  isAdmin: boolean;
  user: { email: string; name: string } | null;
}) => {
  const close = useDisclosureClose();

  return (
    <>
      <NavLinks label="主导航（移动）" onNavigate={close} variant="menu" />
      <div className="border-border mt-2 flex items-center justify-between gap-2 border-t p-2 pt-3">
        <UserMenu isAdmin={isAdmin} user={user} />
        <ModeToggle />
      </div>
    </>
  );
};

const MobileDisclosure = ({
  isAdmin,
  resetKey,
  user,
}: {
  isAdmin: boolean;
  resetKey: string;
  user: { email: string; name: string } | null;
}) => (
  <Disclosure
    align="right"
    className="lg:hidden"
    panelClassName="max-h-[calc(100dvh-4rem)] w-72 max-w-[calc(100vw-2rem)] p-2"
    resetKey={resetKey}
    summary={
      <>
        <Menu aria-hidden="true" className="size-4" />
        <span className="max-[360px]:sr-only">菜单</span>
      </>
    }
    summaryClassName="flex min-h-11 min-w-11 items-center justify-center gap-1 border border-border bg-card px-3 py-2 text-sm text-foreground shadow-control"
  >
    <MobileMenuPanel isAdmin={isAdmin} user={user} />
  </Disclosure>
);

/** The narrow-screen disclosure that holds the full menu; a new route starts it closed. */
export const MobileNav = ({
  isAdmin,
  user,
}: {
  isAdmin: boolean;
  user: { email: string; name: string } | null;
}) => {
  const pathname = usePathname();

  return <MobileDisclosure isAdmin={isAdmin} resetKey={pathname} user={user} />;
};
