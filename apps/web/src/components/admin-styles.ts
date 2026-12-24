import {
  disabledState,
  focusRing,
  invalidState,
} from "@hataraku/ui/lib/recipes";

import { focusRing as surfaceFocusRing } from "#src/components/focus-ring.ts";

/**
 * The BA surface for the raw textarea/select controls the editors render directly instead of
 * through the Input primitive.
 */
export const fieldSurface = `border-input bg-card text-foreground placeholder:text-muted-foreground rounded-lg border ${focusRing} ${invalidState} ${disabledState} disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed max-md:text-base`;

/** Native checkbox/radio controls in the editors keep a visible keyboard focus ring. */
export const checkboxClass =
  "accent-ring size-4 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** The title link inside an admin list row. */
export const rowLinkClass = `${surfaceFocusRing} rounded-sm font-medium hover:underline`;

/**
 * The published/draft pill every admin list shares.
 *
 * Published gets the light-blue BA chip (navy ink on the secondary fill); draft stays a quiet
 * white pill, so status never relies on small success-coloured text on a wash.
 */
export const statusPillClass = (published: boolean): string =>
  published
    ? "label-chip"
    : "border-border bg-card text-muted-foreground inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold";
