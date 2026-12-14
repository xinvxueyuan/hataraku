import { expoClient } from "@better-auth/expo/client";
import { twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import * as SecureStore from "expo-secure-store";

import { apiUrl } from "#src/env.ts";

// The scheme in `app.json`, which the server trusts as this app's origin.
const scheme = "hataraku";

/**
 * The second factor is reported through the plugin callback, not the sign-in response, so the form
 * registers here while it is mounted and the client stays a module singleton.
 */
let twoFactorRequired: (() => void) | undefined;

export const setTwoFactorRequiredHandler = (handler?: () => void) => {
  twoFactorRequired = handler;
};

export const authClient = createAuthClient({
  baseURL: apiUrl,
  plugins: [
    expoClient({ scheme, storage: SecureStore, storagePrefix: scheme }),
    twoFactorClient({
      onTwoFactorRedirect: () => {
        twoFactorRequired?.();
      },
    }),
  ],
});
