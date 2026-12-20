"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useDisclosure } from "@hataraku/components/use-disclosure";
import { ChevronDown, Menu } from "@hataraku/ui/icons";

import { baFocusRing } from "#src/components/ba-focus.ts";
import {
  SETTINGS_NAV_GROUPS,
  settingsPathFor,
} from "#src/lib/settings-registry.ts";
import type { SettingsPath } from "#src/lib/settings-registry.ts";

const linkClass = (active: boolean) =>
  `${baFocusRing} ${
    active
      ? "bg-card text-foreground shadow-ba-control flex min-h-11 items-center rounded-lg px-2.5 py-1.5 font-medium lg:block lg:min-h-0"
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
}: {
  current: SettingsPath;
  onNavigate?: () => void;
}) => (
  <nav
    aria-label="设置"
    className="flex flex-col gap-5 text-sm"
    data-slot="admin-nav"
  >
    {SETTINGS_NAV_GROUPS.map((group) => (
      <div className="flex flex-col gap-1.5" key={group.label}>
        <p className="text-muted-foreground px-2.5 text-xs font-semibold tracking-wide uppercase">
          {group.label}
        </p>
        <ul className="flex flex-col gap-0.5">
          {group.items.map((section) => (
            <li key={section.href}>
              <Link
                aria-current={section.href === current ? "page" : undefined}
                className={linkClass(section.href === current)}
                href={section.href}
                onClick={onNavigate}
                prefetch={section.href === "/settings/api" ? false : undefined}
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
const AdminNav = ({ current }: { current: SettingsPath }) => (
  <AdminNavList current={current} />
);

const MobileDrawer = ({ current }: { current: SettingsPath }) => {
  const { close, detailsRef, onToggle } = useDisclosure();

  return (
    <details className="relative" onToggle={onToggle} ref={detailsRef}>
      <summary
        className={`${baFocusRing} border-border bg-card text-foreground shadow-ba-control inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border px-3 py-1.5 text-sm [&::-webkit-details-marker]:hidden`}
      >
        <Menu aria-hidden="true" className="size-4" />
        设置
        <ChevronDown aria-hidden="true" className="size-3.5" />
      </summary>
      <div className="disclosure-panel bg-popover text-popover-foreground border-border shadow-ba absolute top-full left-0 z-30 mt-2 max-h-[70vh] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border p-3">
        <AdminNavList current={current} onNavigate={close} />
      </div>
    </details>
  );
};

/**
 * The narrow-screen drawer.
 *
 * It reuses `useDisclosure`, so outside pointerdown, Escape (returning focus to the summary), a link
 * activation and a route change all close it the same way the header menus do; keying it on the path
 * is what makes a route change start closed.
 */
const AdminMobileNav = ({ current }: { current: SettingsPath }) => {
  const pathname = usePathname();

  return <MobileDrawer current={current} key={pathname} />;
};

/** The sidebar resolves the active path itself so the server layout can render it once. */
export const SettingsSidebar = () => {
  const pathname = usePathname();
  const current = settingsPathFor(pathname);

  return (
    <>
      <div className="lg:hidden">
        <AdminMobileNav current={current} />
      </div>
      <div className="hidden lg:block">
        <AdminNav current={current} />
      </div>
    </>
  );
};
