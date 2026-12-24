import { TURNSTILE_SCRIPT_SRC, turnstileSiteKey } from "#src/lib/turnstile.ts";

export const GET = () => {
  const key = /^[a-zA-Z0-9_-]+$/u.test(turnstileSiteKey)
    ? turnstileSiteKey
    : "";

  const body = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
    <title>人机验证 · 玖弦小站</title></head><body><main><h1>人机验证</h1>
    ${key === "" ? "<p>验证服务未启用。</p>" : `<div class="cf-turnstile" data-sitekey="${key}"></div><script src="${TURNSTILE_SCRIPT_SRC}" async defer></script>`}
    </main></body></html>`;

  return new Response(body, {
    headers: {
      "cache-control": "no-store",
      "content-security-policy":
        "default-src 'none'; script-src https://challenges.cloudflare.com; script-src-attr 'none'; frame-src https://challenges.cloudflare.com; connect-src https://challenges.cloudflare.com; frame-ancestors 'none'",
      "content-type": "text/html; charset=utf-8",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex, nofollow",
    },
  });
};
