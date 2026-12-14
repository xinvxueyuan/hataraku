import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  emptyStringAsUndefined: true,
  runtimeEnv: process.env,
  server: {
    // Comma separated allowlist. Unset means the deployment is open to any visitor.
    ADMIN_EMAILS: z.string().optional(),
    AUTH_SIGN_IN_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
    AUTH_SIGN_UP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(30),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),
    DATABASE_URL: z.url(),
    EMAIL_FROM: z.string().optional(),
    NODE_ENV: z.enum(["development", "production", "test"]).optional(),
    PORT: z.coerce.number().int().positive().default(3001),
    RESEND_API_KEY: z.string().optional(),
    // Cloudflare Turnstile secret. Unset means no captcha is enforced.
    TURNSTILE_SECRET_KEY: z.string().optional(),
  },
});
