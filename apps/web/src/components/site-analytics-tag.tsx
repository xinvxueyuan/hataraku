"use client";

import { useEffect, useSyncExternalStore } from "react";

import type { AnalyticsScript } from "#src/components/site-analytics-settings.ts";

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

/** There is no event for "the browser's DNT header changed", so the subscription is a no-op. */
const subscribeToNothing = () => () => {
  // The browser has no event for a DNT change, so the store never notifies.
};

const readsDoNotTrack = () => navigator.doNotTrack === "1";

/**
 * Until the browser has answered, the tag is treated as if it must not load: rendering it first and
 * withdrawing it afterwards would already have sent the request the visitor asked to avoid.
 */
const assumeDoNotTrackOnServer = () => true;

/**
 * The public site's analytics tag, or nothing.
 *
 * A plain async script element rather than next/script: that component never puts the tag in the
 * server HTML (it emits a preload and a hydration-time loader), while a third-party analytics tag
 * should be part of the document and run whether or not React has hydrated.
 *
 * Two client-side decisions cannot be made on the server: navigator.doNotTrack exists only in the
 * browser, so when the owner asked to respect it the tag mounts only after the browser has answered.
 * With the preference off the tag is part of the server HTML, which is what a third-party script
 * wants anyway.
 */
export const SiteAnalytics = ({
  nonce,
  script,
}: {
  nonce?: string;
  script: AnalyticsScript;
}) => {
  const doNotTrack = useSyncExternalStore(
    subscribeToNothing,
    readsDoNotTrack,
    assumeDoNotTrackOnServer
  );

  useEffect(() => {
    if (script.provider !== "google") {
      return;
    }

    const layer = window.dataLayer ?? [];

    layer.push(["js", new Date()], ["config", script.siteId]);
    window.dataLayer = layer;
  }, [script]);

  if (script.respectDnt && doNotTrack) {
    return null;
  }

  if (script.provider === "umami") {
    return (
      <script
        async
        data-website-id={script.siteId}
        nonce={nonce}
        src={script.src}
      />
    );
  }

  if (script.provider === "plausible") {
    return (
      <script
        async
        data-domain={script.siteId}
        nonce={nonce}
        src={script.src}
      />
    );
  }

  if (script.provider === "custom") {
    return (
      <script
        async
        data-site-id={script.siteId}
        nonce={nonce}
        src={script.src}
      />
    );
  }

  // Google's tag reads its configuration from the dataLayer; the effect above feeds it.
  return <script async nonce={nonce} src={script.src} />;
};
