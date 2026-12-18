import type { Route } from "next";
import Link from "next/link";
import { Fragment } from "react";

import { focusRing } from "@hataraku/components/focus-ring";

export interface BreadcrumbItem {
  href?: Route;
  label: string;
}

/**
 * The shared trail for detail pages. The final item is the current page; an earlier item without a
 * link is a plain section label (docs use that for a section name).
 */
export const Breadcrumbs = ({
  items,
}: {
  items: readonly BreadcrumbItem[];
}) => {
  if (items.length === 0) {
    return null;
  }

  const lastIndex = items.length - 1;

  return (
    <nav
      aria-label="面包屑"
      className="text-muted-foreground text-sm wrap-anywhere print:hidden"
    >
      <ol className="flex flex-wrap items-center gap-2">
        {items.map((item, index) => {
          const current = index === lastIndex;

          return (
            <Fragment key={`${item.href ?? "current"}-${String(index)}`}>
              {index === 0 ? null : (
                <li aria-hidden="true" className="text-muted-foreground/60">
                  /
                </li>
              )}
              <li>
                {item.href === undefined ? (
                  <span
                    aria-current={current ? "page" : undefined}
                    className={
                      current ? "text-foreground font-medium" : undefined
                    }
                  >
                    {item.label}
                  </span>
                ) : (
                  <Link
                    className={`${focusRing} hover:text-ring inline-flex min-h-6 items-center hover:underline`}
                    href={item.href}
                  >
                    {item.label}
                  </Link>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
};
