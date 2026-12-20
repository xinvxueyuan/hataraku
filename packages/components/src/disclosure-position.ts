export interface DisclosurePlacement {
  maxHeight: number;
  side: "above" | "below";
}

const VIEWPORT_GAP = 16;
const MIN_USABLE_HEIGHT = 120;

export const fitDisclosurePanel = (
  triggerTop: number,
  triggerBottom: number,
  viewportHeight: number
): DisclosurePlacement => {
  const below = Math.max(
    0,
    Math.floor(viewportHeight - triggerBottom - VIEWPORT_GAP)
  );

  const above = Math.max(0, Math.floor(triggerTop - VIEWPORT_GAP));
  const side = below < MIN_USABLE_HEIGHT && above > below ? "above" : "below";

  return { maxHeight: side === "above" ? above : below, side };
};
