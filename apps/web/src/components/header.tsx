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
    <header className="bg-background/80 sticky top-0 z-20 border-b backdrop-blur-md print:hidden">
      <div
        aria-hidden="true"
        className="reading-progress bg-primary/80 pointer-events-none absolute inset-x-0 -bottom-px h-0.5"
        data-slot="reading-progress"
      />
      <div className="mx-auto flex min-h-14 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <Link
          className={`${focusRing} font-heading flex min-w-0 flex-1 items-center gap-2.5 rounded-md py-2 text-lg font-semibold tracking-tight lg:flex-none`}
          href="/"
        >
          <span
            aria-hidden="true"
            className="bg-primary before:bg-primary-foreground/50 relative size-3 shrink-0 rounded-sm before:absolute before:inset-x-0 before:top-1/2 before:h-px"
          />
          <span className="truncate">{site.name}</span>
        </Link>

        <div className="hidden min-w-0 flex-1 justify-center lg:flex">
          <NavLinks label="主导航" />
        </div>

        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <UserMenu isAdmin={isAdmin} user={session?.user ?? null} />
          <ModeToggle />
        </div>
        <div className="ml-auto flex shrink-0 items-center lg:hidden">
          <MobileNav isAdmin={isAdmin} user={session?.user ?? null} />
        </div>
      </div>
    </header>
  );
};
