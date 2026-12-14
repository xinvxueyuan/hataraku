import { describe, expect, it } from "vite-plus/test";

import { readClientAddress } from "./client-address.ts";

describe("client address resolution", () => {
  it("prefers the address Cloudflare wrote over Caddy's edge address", () => {
    const headers = new Headers({
      "cf-connecting-ip": "203.0.113.8",
      "x-forwarded-for": "172.70.1.2",
    });

    expect(readClientAddress(headers)).toBe("203.0.113.8");
  });

  it("falls back to the first hop of another proxy's chain", () => {
    const headers = new Headers({
      "x-forwarded-for": "198.51.100.4, 10.0.0.1",
    });

    expect(readClientAddress(headers)).toBe("198.51.100.4");
  });

  it("returns null when neither header carries an address", () => {
    expect(readClientAddress(new Headers())).toBeNull();
  });
});
