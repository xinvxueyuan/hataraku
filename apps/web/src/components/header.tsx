import Link from "next/link";

import { ModeToggle } from "#src/components/mode-toggle.tsx";
import { MobileNav, NavLinks } from "#src/components/nav-links.tsx";
import { loadSiteIdentity } from "#src/components/site-content.ts";
import { UserMenu } from "#src/components/user-menu.tsx";
import { isSiteOwner } from "#src/server/admin.ts";
import { getSession } from "#src/server/session.ts";

const focusRing =
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

/**
 * The site header: brand, main navigation, account and theme controls.
 *
 * The navigation collapses into a `<details>` disclosure on narrow screens. It is opened by click,
 * Enter or Space and the links inside are ordinary tab stops — the menu never depends on hover, so
 * it works with a keyboard and a touch screen alike.
 */
export const Header = async () => {
  const session = await getSession();
  const site = await loadSiteIdentity();
  const isAdmin = session === null ? false : isSiteOwner(session.user.email);

  return (
    <header className="bg-background/80 sticky top-0 z-20 border-b backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
        <Link
          className={`${focusRing} flex min-w-0 items-center gap-2 rounded-md text-sm font-semibold tracking-tight`}
          href="/"
        >
          <span
            aria-hidden="true"
            className="bg-primary size-2.5 shrink-0 rounded-sm"
          />
          <span className="truncate">{site.name}</span>
        </Link>

        <div className="hidden shrink-0 lg:block">
          <NavLinks label="主导航" />
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <UserMenu isAdmin={isAdmin} user={session?.user ?? null} />
          <ModeToggle />
          <MobileNav />
        </div>
      </div>
    </header>
  );
};
