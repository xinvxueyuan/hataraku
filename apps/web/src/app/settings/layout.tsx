import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";

import { SettingsSidebar } from "#src/components/admin-nav.tsx";
import { QueryProvider } from "#src/components/query-provider.tsx";
import { loadSiteIdentity } from "#src/components/site-content.ts";
import { settingsTitleFor } from "#src/lib/settings-title.ts";
import { requireSession } from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * Every settings page keeps the noindex rule and gets a section title from its path. The proxy
 * already stamps `x-pathname` for this section, and the layout body reads the same header.
 */
export const generateMetadata = async (): Promise<Metadata> => {
  const [requestHeaders, site] = await Promise.all([
    headers(),
    loadSiteIdentity(),
  ]);

  const pathname = requestHeaders.get("x-pathname") ?? "/settings/admin";
  const suffix = `· ${site.name}`;

  return {
    robots: { follow: false, index: false },
    title: {
      default: settingsTitleFor(pathname),
      template: `%s ${suffix}`,
    },
  };
};

/**
 * The settings frame is rendered once for every settings route. Only the page content changes, so
 * client navigation keeps the sidebar mounted and the surface does not look like a new orphan page.
 */
/** The proxy only sets x-pathname for this section, so the path itself is the safe login target. */
const loginTargetFor = (pathname: string) =>
  pathname.startsWith("/settings") ? pathname : "/settings/admin";

const SettingsLayout = async ({ children }: { children: ReactNode }) => {
  const requestHeaders = await headers();
  const pathname = requestHeaders.get("x-pathname") ?? "/settings/admin";

  await requireSession(loginTargetFor(pathname));
  const { role } = await serverCall.authors.me();

  return (
    <section className="mx-auto w-full max-w-5xl" data-slot="admin-shell">
      <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
        <div
          className="border-border bg-muted/70 rounded-2xl border p-3 lg:sticky lg:top-20 lg:self-start"
          data-slot="admin-sidebar"
        >
          <SettingsSidebar role={role} />
        </div>

        <div
          className="grid min-w-0 gap-6 [&_[data-slot=settings-page]]:min-w-0 [&_[data-slot=settings-page]>*]:min-w-0 [&>*]:min-w-0"
          data-slot="admin-content"
        >
          <QueryProvider>{children}</QueryProvider>
        </div>
      </div>
    </section>
  );
};

export default SettingsLayout;
