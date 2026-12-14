/**
 * Headers that identify the visitor behind the deployment's proxies.
 *
 * Cloudflare writes `CF-Connecting-IP` at its edge. Caddy then sets `X-Forwarded-For` to the
 * edge's socket address, so reading that header alone would put every visitor behind one edge
 * into the same rate-limit bucket. The VPS admits origin traffic only from Cloudflare; for any
 * other deployment, a single-value `X-Forwarded-For` from its own proxy is the fallback.
 */
export const CLIENT_IP_HEADERS = [
  "cf-connecting-ip",
  "x-forwarded-for",
] as const;

/** The first hop of the first configured header that carries one. */
export const readClientAddress = (headers: Headers): string | null => {
  for (const name of CLIENT_IP_HEADERS) {
    const value = headers.get(name);

    if (value === null) {
      continue;
    }

    const [address] = value.split(",");
    const trimmed = address?.trim() ?? "";

    if (trimmed !== "") {
      return trimmed;
    }
  }

  return null;
};
