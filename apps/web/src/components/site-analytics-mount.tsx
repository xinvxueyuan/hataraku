import { resolveAnalyticsScript } from "#src/components/site-analytics-settings.ts";
import { SiteAnalytics } from "#src/components/site-analytics.tsx";
import { loadAnalyticsSettings } from "#src/components/site-content.ts";

/**
 * Reads the owner's analytics settings and mounts the client tag only when something will load.
 *
 * A server wrapper rather than a read inside the layout: the layout stays synchronous, and the one
 * place that needs the settings is the place that fetches them.
 *
 * Analytics is measured on the deployed site, not while someone is editing it. This build check
 * also keeps the analytics tag out of public pages unless the owner configured an active script.
 */
export const SiteAnalyticsMount = async ({ nonce }: { nonce?: string }) => {
  if (process.env.NODE_ENV !== "production") {
    return null;
  }

  const script = resolveAnalyticsScript(await loadAnalyticsSettings());

  return script === null ? null : (
    <SiteAnalytics nonce={nonce} script={script} />
  );
};
