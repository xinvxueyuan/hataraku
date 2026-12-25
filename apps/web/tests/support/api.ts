import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { z } from "zod";

import type { AppRouterClient } from "@hataraku/api";

import { E2E_OWNER_EMAIL, E2E_OWNER_PASSWORD } from "./owner.ts";
import { e2eBaseURL } from "./server.ts";

export const password = "correct-horse-battery";

export const uniqueEmail = () => `${crypto.randomUUID()}@example.com`;

let ownerCookie: Promise<string> | undefined;

const getOwnerCookie = async () => {
  ownerCookie ??= (async () => {
    const response = await fetch(`${e2eBaseURL}/api/auth/sign-in/email`, {
      body: JSON.stringify({
        email: E2E_OWNER_EMAIL,
        password: E2E_OWNER_PASSWORD,
      }),
      headers: { "content-type": "application/json", origin: e2eBaseURL },
      method: "POST",
    });

    if (!response.ok) {
      throw new Error(`Owner sign-in failed with ${response.status}`);
    }

    return response.headers
      .getSetCookie()
      .map((header) => header.split(";")[0])
      .join("; ");
  })();

  return await ownerCookie;
};

export const promoteTestAccount = async (email: string) => {
  const admin: AppRouterClient = createORPCClient(
    new RPCLink({
      headers: { cookie: await getOwnerCookie() },
      url: `${e2eBaseURL}/rpc`,
    })
  );

  const accounts = await admin.authors.adminList();
  const account = accounts.find((item) => item.email === email);

  if (account === undefined) {
    throw new Error("Test account was not found.");
  }

  await admin.authors.setRole({ role: "admin", userId: account.userId });
};

export const createTodo = async (client: AppRouterClient, title: string) =>
  await client.todos.create({ title });

/** Signs up through the running server, as the sign-up form does, and returns a client that calls as the new user. */
export const signUp = async (email = uniqueEmail()) => {
  const response = await fetch(`${e2eBaseURL}/api/auth/sign-up/email`, {
    body: JSON.stringify({ email, name: "Test User", password }),
    headers: { "content-type": "application/json", origin: e2eBaseURL },
    method: "POST",
  });

  if (!response.ok) {
    throw new Error(`Sign up failed with ${response.status}`);
  }

  const { user } = z
    .object({ user: z.object({ id: z.string() }) })
    .parse(await response.json());

  const admin: AppRouterClient = createORPCClient(
    new RPCLink({
      headers: { cookie: await getOwnerCookie() },
      url: `${e2eBaseURL}/rpc`,
    })
  );

  await admin.authors.setRole({ role: "admin", userId: user.id });

  const cookie = response.headers
    .getSetCookie()
    .map((header) => header.split(";")[0])
    .join("; ");

  const client: AppRouterClient = createORPCClient(
    new RPCLink({ headers: { cookie }, url: `${e2eBaseURL}/rpc` })
  );

  return { client, cookie, email, userId: user.id };
};
