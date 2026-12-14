import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const readEnv = () =>
  createEnv({
    emptyStringAsUndefined: true,
    runtimeEnv: process.env,
    server: {
      ADMIN_EMAILS: z.string().optional(),
      AUTH_SIGN_IN_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
      AUTH_SIGN_UP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(30),
      BETTER_AUTH_SECRET: z.string().min(32),
      BETTER_AUTH_URL: z.url(),
      DATABASE_URL: z.url(),
      // The password-reset mail. Both are optional so a deployment without mail still runs; the
      // reset callback reports the missing configuration instead of failing to start.
      EMAIL_FROM: z.string().optional(),
      RESEND_API_KEY: z.string().optional(),
      TURNSTILE_SECRET_KEY: z.string().optional(),
    },
  });
