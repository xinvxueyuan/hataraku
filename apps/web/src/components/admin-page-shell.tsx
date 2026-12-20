import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { buttonVariants } from "@hataraku/ui/components/button";
import { cn } from "@hataraku/ui/lib/utils";

import { baFocusRing } from "#src/components/ba-focus.ts";
import type { SettingsPath } from "#src/lib/settings-registry.ts";

/**
 * A settings page's header and content. The frame (sidebar + content column) lives in
 * `app/settings/layout.tsx`, so pages only describe themselves; the shared layout stays mounted
 * while the route changes.
 */
export const SettingsPageHeader = ({
  action,
  description,
  title,
}: {
  action?: ReactNode;
  description: string;
  title: string;
}) => (
  <div className="flex flex-wrap items-end justify-between gap-4">
    <div className="grid gap-1">
      <h1 className="ba-section-title font-heading text-foreground text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
        {title}
      </h1>
      <p className="text-muted-foreground text-sm">{description}</p>
    </div>
    {action}
  </div>
);

/** The way back from an editor to its index. */
export const AdminBackLink = ({ href }: { href: SettingsPath }) => (
  <nav className="text-sm">
    <Link
      className={`${baFocusRing} text-muted-foreground hover:text-ring rounded-sm hover:underline`}
      href={href}
    >
      ← 返回列表
    </Link>
  </nav>
);

/** The primary create link shared by every settings collection header. */
export const AdminCreateLink = <T extends string>({
  href,
  label,
}: {
  href: Route<T>;
  label: string;
}) => (
  <Link
    className={cn(
      buttonVariants({ size: "lg" }),
      "h-auto min-h-9 max-w-full min-w-0 whitespace-normal"
    )}
    data-slot="admin-create-link"
    href={href}
  >
    {label}
  </Link>
);
