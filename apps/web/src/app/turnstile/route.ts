import { TURNSTILE_SCRIPT_SRC, turnstileSiteKey } from "#src/lib/turnstile.ts";

/**
 * The native app's captcha document.
 *
 * A route handler, not a React page: this lives inside an 80px WebView, so it must not load the
 * site shell, providers, session lookup, database reads, or application JavaScript. The document
 * renders Cloudflare's widget and forwards its messages through `ReactNativeWebView`.
 */

const inlineScript = `(() => {
  const post = (message) => {
    window.ReactNativeWebView?.postMessage(JSON.stringify(message));
  };
  const sitekey = ${JSON.stringify(turnstileSiteKey).replaceAll("<", "\\u003c")};

  if (sitekey === "") {
    post({ type: "disabled" });
    return;
  }

  const target = document.querySelector("#turnstile");
  const startedAt = Date.now();
  const render = () => {
    if (Date.now() - startedAt > 15_000) {
      post({ type: "failed" });
      return;
    }

    if (
      !document.contains(target) ||
      typeof window.turnstile?.render !== "function"
    ) {
      setTimeout(render, 50);
      return;
    }

    try {
      window.turnstile.render(target, {
        callback: (token) => post({ token, type: "token" }),
        "error-callback": () => post({ type: "reset" }),
        "expired-callback": () => post({ type: "reset" }),
        sitekey,
        theme: "auto",
      });
    } catch {
      post({ type: "failed" });
    }
  };

  render();
})();`;

const turnstileOrigin =
  turnstileSiteKey === "" ? "" : " https://challenges.cloudflare.com";

const contentSecurityPolicy = [
  "default-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  `script-src 'unsafe-inline'${turnstileOrigin}`,
  "script-src-attr 'none'",
  "style-src 'unsafe-inline'",
  turnstileSiteKey === ""
    ? "connect-src 'none'"
    : "connect-src https://challenges.cloudflare.com",
  turnstileSiteKey === ""
    ? "frame-src 'none'"
    : "frame-src https://challenges.cloudflare.com",
].join("; ");

const turnstileDocument = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="robots" content="noindex, nofollow" />
    <title>人机验证 · 夜行栈</title>
    <style>
      :root { color-scheme: light dark; }
      * { box-sizing: border-box; }
      html, body { height: 100%; }
      body {
        align-items: center;
        background: Canvas;
        color: CanvasText;
        display: flex;
        font-family: system-ui, sans-serif;
        justify-content: center;
        margin: 0;
      }
      main {
        align-items: center;
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 8px;
      }
      #turnstile { min-height: 65px; }
      p {
        color: color-mix(in srgb, CanvasText 62%, Canvas);
        font-size: 11px;
        line-height: 1.4;
        margin: 0;
        text-align: center;
      }
    </style>
  </head>
  <body>
    <main>
      <div id="turnstile"></div>
      <p>完成验证后返回应用</p>
    </main>
    <script>${inlineScript}</script>
    ${turnstileSiteKey === "" ? "" : `<script src="${TURNSTILE_SCRIPT_SRC}" async></script>`}
  </body>
</html>`;

export const GET = () =>
  new Response(turnstileDocument, {
    headers: {
      "cache-control": "no-store",
      "content-security-policy": contentSecurityPolicy,
      "content-type": "text/html; charset=utf-8",
      "permissions-policy": "camera=(), geolocation=(), microphone=()",
      "referrer-policy": "no-referrer",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex, nofollow",
    },
  });
