"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Disclosure,
  useDisclosureClose,
} from "@hataraku/components/disclosure";
import type { UserRole } from "@hataraku/db/schema/authors";
import { ChevronDown, Menu } from "@hataraku/ui/icons";

import { focusRing } from "#src/components/focus-ring.ts";
import {
  SETTINGS_NAV_GROUPS,
  settingsPathFor,
} from "#src/lib/settings-registry.ts";
import type { SettingsPath } from "#src/lib/settings-registry.ts";

const visibleFor = (href: string, role: UserRole) => {
  if (href === "/settings/admin/taxonomy") {
    return role === "editor" || role === "admin";
  }

  if (
    href === "/settings/admin/authors" ||
    href === "/settings/admin/profile"
  ) {
    return role === "admin";
  }

  if (href.startsWith("/settings/admin/")) {
    return (
      role === "admin" ||
      ((role === "author" || role === "editor") &&
        [
          "/posts",
          "/micro",
          "/diary",
          "/projects",
          "/albums",
          "/changelog",
        ].some((part) => href.endsWith(part)))
    );
  }

  return href !== "/settings/api" || role !== "reader";
};

const linkClass = (active: boolean) =>
  `${focusRing} ${
    active
      ? "bg-card text-foreground shadow-control flex min-h-11 items-center rounded-lg px-2.5 py-1.5 font-medium lg:block lg:min-h-0"
      : "text-muted-foreground hover:bg-card/70 hover:text-foreground flex min-h-11 items-center rounded-lg px-2.5 py-1.5 transition-colors lg:block lg:min-h-0"
  }`;

/**
 * The settings sections, as a vertical list.
 *
 * It is one component so the desktop column and the narrow-screen drawer cannot drift apart; the
 * landmark label and `aria-current` are the same in both.
 */
const AdminNavList = ({
  current,
  onNavigate,
  role,
}: {
  current: SettingsPath;
  onNavigate?: () => void;
  role: UserRole;
}) => (
  <nav
    aria-label="设置"
    className="flex flex-col gap-5 text-sm"
    data-slot="admin-nav"
  >
    <Link
      className={linkClass(false)}
      href="/settings?account=1"
      onClick={onNavigate}
    >
      账号资料
    </Link>
    {SETTINGS_NAV_GROUPS.filter((group) =>
      group.items.some((section) => visibleFor(section.href, role))
    ).map((group) => (
      <div className="flex flex-col gap-1.5" key={group.label}>
        <p className="text-muted-foreground px-2.5 text-xs font-semibold tracking-wide uppercase">
          {group.label}
        </p>
        <ul className="flex flex-col gap-0.5">
          {group.items
            .filter((section) => visibleFor(section.href, role))
            .map((section) => (
              <li key={section.href}>
                <Link
                  aria-current={section.href === current ? "page" : undefined}
                  className={linkClass(section.href === current)}
                  href={section.href}
                  onClick={onNavigate}
                  prefetch={
                    section.href === "/settings/api" ? false : undefined
                  }
                >
                  {section.label}
                </Link>
              </li>
            ))}
        </ul>
      </div>
    ))}
  </nav>
);

/** The desktop sidebar column. The shell keeps it sticky; the list itself owns no positioning. */
const AdminNav = ({
  current,
  role,
}: {
  current: SettingsPath;
  role: UserRole;
}) => <AdminNavList current={current} role={role} />;

const MobileAdminPanel = ({
  current,
  role,
}: {
  current: SettingsPath;
  role: UserRole;
}) => {
  const close = useDisclosureClose();

  return <AdminNavList current={current} onNavigate={close} role={role} />;
};

const MobileDrawer = ({
  current,
  resetKey,
  role,
}: {
  current: SettingsPath;
  resetKey: string;
  role: UserRole;
}) => (
  <Disclosure
    align="left"
    panelClassName="max-h-[70vh] w-72 max-w-[calc(100vw-2rem)] p-3"
    resetKey={resetKey}
    summary={
      <>
        <Menu aria-hidden="true" className="size-4" />
        设置
        <ChevronDown aria-hidden="true" className="size-3.5" />
      </>
    }
    summaryClassName="inline-flex min-h-11 items-center gap-2 border border-border bg-card px-3 py-1.5 text-sm text-foreground shadow-control"
  >
    <MobileAdminPanel current={current} role={role} />
  </Disclosure>
);

/**
 * The narrow-screen drawer.
 *
 * It reuses the shared `Disclosure`, so outside pointerdown, Escape (returning focus to the summary),
 * a link activation and a route change all close it the same way the header menus do.
 */
const AdminMobileNav = ({
  current,
  role,
}: {
  current: SettingsPath;
  role: UserRole;
}) => {
  const pathname = usePathname();

  return <MobileDrawer current={current} resetKey={pathname} role={role} />;
};

/** The sidebar resolves the active path itself so the server layout can render it once. */
export const SettingsSidebar = ({ role }: { role: UserRole }) => {
  const pathname = usePathname();
  const current = settingsPathFor(pathname);

  return (
    <>
      <div className="lg:hidden">
        <AdminMobileNav current={current} role={role} />
      </div>
      <div className="hidden lg:block">
        <AdminNav current={current} role={role} />
      </div>
    </>
  );
};
