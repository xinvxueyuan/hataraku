"use client";

import dynamic from "next/dynamic";

import type { AnalyticsScript } from "#src/components/site-analytics-settings.ts";

const AnalyticsTag = dynamic(async () => {
  const analyticsModule =
    await import("#src/components/site-analytics-tag.tsx");

  return analyticsModule.SiteAnalytics;
});

/**
 * A tiny client boundary that loads the tag implementation only when the server found an active
 * analytics configuration. It still server-renders when mounted, so non-DNT tags stay in the HTML.
 */
export const SiteAnalytics = ({
  nonce,
  script,
}: {
  nonce?: string;
  script: AnalyticsScript;
}) => <AnalyticsTag nonce={nonce} script={script} />;
