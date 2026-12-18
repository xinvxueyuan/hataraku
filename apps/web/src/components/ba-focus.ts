import { focusRing } from "@hataraku/components/focus-ring";

/**
 * The shared focus ring without its compact-link radius.
 *
 * Surface classes such as `.ba-card`, `.ba-content-row` and `.ba-action` own the radius of the
 * element; pairing them with the compact-link ring would override it with a 4px corner.
 */
export const baFocusRing = focusRing.replace("rounded-sm ", "");
