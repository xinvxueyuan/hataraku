"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

import { Button } from "@hataraku/ui/components/button";

import { TURNSTILE_SCRIPT_SRC, turnstileSiteKey } from "#src/lib/turnstile.ts";

interface TurnstileRenderOptions {
  callback: (token: string) => void;
  "error-callback": () => void;
  "expired-callback": () => void;
  sitekey: string;
  theme: "auto" | "dark" | "light";
}

interface TurnstileApi {
  render: (element: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/**
 * Renders the Cloudflare Turnstile widget and reports its token.
 *
 * Explicit rendering, not the `cf-turnstile` class: React mounts the container after the script
 * loads, and the implicit renderer only scans the DOM once, which leaves the widget blank.
 */
export const TurnstileWidget = ({
  nonce,
  onToken,
  resetSignal = 0,
}: {
  nonce?: string;
  onToken: (token: string) => void;
  resetSignal?: number;
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const callbackRef = useRef(onToken);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    callbackRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    const timeout =
      failed || loaded
        ? undefined
        : window.setTimeout(() => {
            setFailed(true);
            callbackRef.current("");
          }, 15_000);

    return () => {
      if (timeout !== undefined) {
        window.clearTimeout(timeout);
      }
    };
  }, [failed, loaded]);

  useEffect(() => {
    const container = containerRef.current;

    if (!loaded || container === null || window.turnstile === undefined) {
      return;
    }

    if (widgetIdRef.current !== null) {
      return;
    }

    widgetIdRef.current = window.turnstile.render(container, {
      callback: (token: string) => {
        callbackRef.current(token);
      },
      "error-callback": () => {
        setFailed(true);
        callbackRef.current("");
      },
      "expired-callback": () => {
        callbackRef.current("");
      },
      sitekey: turnstileSiteKey,
      theme: "auto",
    });
  }, [loaded]);

  useEffect(() => {
    if (
      resetSignal === 0 ||
      widgetIdRef.current === null ||
      window.turnstile === undefined
    ) {
      return;
    }

    callbackRef.current("");
    window.turnstile.reset(widgetIdRef.current);
  }, [resetSignal]);

  if (failed) {
    return (
      <div className="border-border bg-muted/40 flex flex-col items-start gap-2 rounded-lg border p-3">
        <p className="text-muted-foreground text-sm" role="alert">
          人机验证没有加载出来。请检查网络，或关闭广告拦截后重试。
        </p>
        <Button
          onClick={() => {
            window.location.reload();
          }}
          type="button"
          variant="outline"
        >
          重新加载验证
        </Button>
      </div>
    );
  }

  return (
    <>
      <Script
        nonce={nonce}
        onLoad={() => {
          setFailed(false);
          setLoaded(true);
        }}
        onError={() => {
          setFailed(true);
          callbackRef.current("");
        }}
        src={TURNSTILE_SCRIPT_SRC}
        strategy="afterInteractive"
      />
      <div className="min-h-18 w-full" ref={containerRef} />
    </>
  );
};
