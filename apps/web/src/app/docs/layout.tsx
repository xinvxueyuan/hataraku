import type { ReactNode } from "react";

import { DocsMobileNav, DocsSidebar } from "#src/components/docs-sidebar.tsx";
import { docs } from "#src/server/docs.ts";

/**
 * The docs shell.
 *
 * The sidebar is derived from `content/docs` at render time: adding a markdown file is the whole
 * publishing step for a new page, which is the lifecycle this subsection owns (version-controlled
 * files, no database, no admin session). The narrow-screen drawer is mounted above the content so
 * the table of contents stays a single column on a phone.
 */
const DocsLayout = ({ children }: { children: ReactNode }) => (
  <div className="w-full" data-slot="docs">
    <div className="flex w-full flex-col gap-4 sm:gap-8 lg:flex-row lg:gap-12">
      <div className="hidden w-56 shrink-0 lg:block print:hidden">
        <div className="surface-panel sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain p-4">
          <DocsSidebar docs={docs} />
        </div>
      </div>
      <div className="sticky top-16 z-20 [--toc-panel-top:7.25rem] lg:hidden print:hidden">
        <DocsMobileNav docs={docs} />
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  </div>
);

export default DocsLayout;
