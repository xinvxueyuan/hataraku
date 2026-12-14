import { createCn } from "cn/config";

/**
 * The design system's class-name merger.
 *
 * `text-control` is a custom font-size token. Without registering it, the merger treats it as a
 * text colour and drops a real colour utility such as `text-primary-foreground` whenever a small
 * control combines the two — which is exactly the primary small button. Register the token once
 * here so every primitive merges the same way.
 */
export const cn = createCn({
  extend: { classGroups: { "font-size": [{ text: ["control"] }] } },
});
