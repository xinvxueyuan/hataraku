import type { Metadata, Route } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { PASSWORD_MIN_LENGTH } from "@hataraku/auth";

import { AuthForm } from "#src/components/auth-form.tsx";
import { QueryProvider } from "#src/components/query-provider.tsx";
import { getSession } from "#src/server/session.ts";

export const metadata: Metadata = {
  description: "登录夜行栈，继续写作与管理。",
  robots: { follow: false, index: false },
  title: "登录",
};

const FALLBACK_REDIRECT = "/todos";
const ALLOWED_PREFIXES = ["/todos", "/settings"] as const;

/**
 * Accept only a same-origin path under an allowed section. The type assertion at the end is safe
 * because every returned path was checked here: single leading slash, no backslash, no dot-segment,
 * no scheme, no protocol-relative host; the URL parser is used for the final normalisation.
 */
const isAllowedRoute = (candidate: string): candidate is Route =>
  candidate === "/" ||
  ALLOWED_PREFIXES.some(
    (prefix) => candidate === prefix || candidate.startsWith(`${prefix}/`)
  );

const safeRedirect = (value: string | string[] | undefined): Route => {
  if (value === undefined || Array.isArray(value) || value === "") {
    return FALLBACK_REDIRECT;
  }

  if (
    value.trim() !== value ||
    !value.startsWith("/") ||
    value.startsWith("//")
  ) {
    return FALLBACK_REDIRECT;
  }

  if (value.includes("\\")) {
    return FALLBACK_REDIRECT;
  }

  let decoded: string;

  try {
    decoded = decodeURIComponent(value);
  } catch {
    return FALLBACK_REDIRECT;
  }

  if (
    decoded.startsWith("//") ||
    decoded.includes("\\") ||
    decoded.includes("..") ||
    /^[a-z][a-z0-9+.-]*:/iu.test(decoded)
  ) {
    return FALLBACK_REDIRECT;
  }

  let path: string;

  try {
    const url = new URL(value, "http://local.invalid");

    if (url.origin !== "http://local.invalid") {
      return FALLBACK_REDIRECT;
    }

    path = url.pathname;
  } catch {
    return FALLBACK_REDIRECT;
  }

  return isAllowedRoute(path) ? path : FALLBACK_REDIRECT;
};

const LoginPage = async ({ searchParams }: PageProps<"/login">) => {
  const { redirect: target } = await searchParams;
  const redirectTo = safeRedirect(target);
  const requestHeaders = await headers();
  const nonce = requestHeaders.get("x-nonce") ?? undefined;

  if (await getSession()) {
    redirect(redirectTo);
  }

  return (
    <QueryProvider>
      <AuthForm
        minPasswordLength={PASSWORD_MIN_LENGTH}
        nonce={nonce}
        redirectTo={redirectTo}
      />
    </QueryProvider>
  );
};

export default LoginPage;
