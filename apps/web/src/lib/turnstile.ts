/** Cloudflare's explicit-render loader, shared by the web widget and the native bridge document. */
export const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/**
 * The public half of the Turnstile key. Unset means no widget: the auth plugin is also absent when
 * the deployment has no secret, so the two sides agree without a separate flag.
 */
export const turnstileSiteKey =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
