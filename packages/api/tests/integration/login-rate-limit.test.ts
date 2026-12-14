import { describe, expect, it } from "vite-plus/test";

import { createAuth } from "@hataraku/auth";

import { db } from "../support/api.ts";

const SECRET = "test-secret-that-is-at-least-32-characters";

const auth = createAuth({
  baseURL: "http://localhost",
  db,
  secret: SECRET,
  signInMaxAttempts: 2,
});

const signIn = async (email: string, address: string) => {
  const response = await auth.handler(
    new Request("http://localhost/api/auth/sign-in/email", {
      body: JSON.stringify({ email, password: "wrong-password" }),
      headers: {
        "cf-connecting-ip": address,
        "content-type": "application/json",
        origin: "http://localhost",
      },
      method: "POST",
    })
  );

  await response.arrayBuffer();

  return response.status;
};

describe("sign-in rate limit", () => {
  it("budgets each Cloudflare client address separately", async () => {
    const email = `rate-limit-${crypto.randomUUID()}@example.com`;

    await expect(signIn(email, "203.0.113.21")).resolves.toBe(401);
    await expect(signIn(email, "203.0.113.21")).resolves.toBe(401);
    await expect(signIn(email, "203.0.113.21")).resolves.toBe(429);
    await expect(signIn(email, "203.0.113.22")).resolves.toBe(401);
  });
});
