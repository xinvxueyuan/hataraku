import { createAuth, createInvitationSender } from "@hataraku/auth";
import { createDb } from "@hataraku/db";

import { env } from "#src/env.ts";

export const db = createDb(env.DATABASE_URL);

export const sendAuthorInvitation = createInvitationSender({
  baseURL: env.BETTER_AUTH_URL,
  emailFrom: env.EMAIL_FROM,
  resendApiKey: env.RESEND_API_KEY,
});

export const auth = createAuth({
  baseURL: env.BETTER_AUTH_URL,
  db,
  emailFrom: env.EMAIL_FROM,
  resendApiKey: env.RESEND_API_KEY,
  secret: env.BETTER_AUTH_SECRET,
  signInMaxAttempts: env.AUTH_SIGN_IN_MAX_ATTEMPTS,
  signUpMaxAttempts: env.AUTH_SIGN_UP_MAX_ATTEMPTS,
  turnstileSecretKey: env.TURNSTILE_SECRET_KEY,
});
