import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { betterAuth } from "better-auth";
import { captcha, twoFactor } from "better-auth/plugins";

import type { Database } from "@hataraku/db";
import * as schema from "@hataraku/db/schema/auth";
import { userRoles } from "@hataraku/db/schema/authors";

import { CLIENT_IP_HEADERS } from "./client-address.ts";
import {
  authorInvitationMail,
  passwordResetMail,
  resendSender,
  verificationMail,
} from "./email.ts";
import type { EmailSender } from "./email.ts";
import { withLoginAttempts } from "./login-attempts.ts";

/**
 * Sign-in budget per client address. The acceptance criterion carried over from the
 * previous stack is that 20 concurrent sign-ins admit exactly 5.
 */
const SIGN_IN_WINDOW_SECONDS = 15 * 60;
const SIGN_IN_MAX_ATTEMPTS = 5;

/**
 * Sign-up budget. Better Auth's built-in rule for `/sign-up*` is 3 per 10 seconds, which a
 * test run that creates several users trips over; a per-hour budget still bounds abuse.
 */
const SIGN_UP_WINDOW_SECONDS = 60 * 60;
const SIGN_UP_MAX_ATTEMPTS = 30;

/**
 * v2 enforced at least 16 characters and at most 200
 * (nightstack/src/lib/supabase/password-policy.ts). Better Auth enforces the same two bounds on
 * sign-up, set-password, change-password and reset-password; sign-in only checks the ceiling, so an
 * account created under the old eight-character default can still sign in and raise its password.
 *
 * Better Auth has no option for a local common-password blocklist, so v2's weak-password list and
 * its "must not contain your email" rule have no counterpart here. The supported alternative is the
 * `haveIBeenPwned` plugin (a breached-password check that calls an external service); it is not
 * enabled — see artifacts/h26/README.md for the tradeoff.
 */
export const PASSWORD_MIN_LENGTH = 16;
export const PASSWORD_MAX_LENGTH = 200;

interface AuthOptions {
  db: Database;
  baseURL: string;
  secret: string;
  /** Name shown in the authenticator app when enrolling TOTP. */
  issuer?: string | undefined;
  /**
   * Cloudflare Turnstile secret key. The captcha plugin cannot verify anything without it,
   * so it is registered only when one is configured: a deployment without a key has no
   * captcha, and `apps/server/.env` deliberately carries none so the e2e stack runs without it.
   */
  turnstileSecretKey?: string | undefined;
  /** Sign-in rate-limit budget per client address; defaults to the deployment policy below. */
  signInMaxAttempts?: number | undefined;
  /** Sign-up rate-limit budget per client address; defaults to the deployment policy below. */
  signUpMaxAttempts?: number | undefined;
  /**
   * The `From` header for the password-reset mail, e.g. `夜行栈 <noreply@example.com>`. Deployment
   * configuration; a blank value is treated as "mail is not configured".
   */
  emailFrom?: string | undefined;
  /** Resend API key. Without it the reset callback throws a readable error instead of doing nothing. */
  resendApiKey?: string | undefined;
  /**
   * The transport, for callers that own sending (tests capture here). Defaults to Resend when
   * `resendApiKey` is set; otherwise the reset callback reports that mail is not configured.
   */
  sendEmail?: EmailSender | undefined;
}

export const createAuth = ({
  db,
  baseURL,
  secret,
  issuer = "hataraku",
  turnstileSecretKey,
  signInMaxAttempts = SIGN_IN_MAX_ATTEMPTS,
  signUpMaxAttempts = SIGN_UP_MAX_ATTEMPTS,
  emailFrom,
  resendApiKey,
  sendEmail,
}: AuthOptions) => {
  const hasTurnstile =
    turnstileSecretKey !== undefined && turnstileSecretKey !== "";

  const from = emailFrom?.trim() ?? "";

  const transport =
    sendEmail ??
    (resendApiKey === undefined ? undefined : resendSender(resendApiKey));

  const auth = betterAuth({
    advanced: {
      ipAddress: {
        ipAddressHeaders: [...CLIENT_IP_HEADERS],
      },
    },
    baseURL,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    databaseHooks: {
      user: {
        create: {
          after: async (created) => {
            await db
              .insert(userRoles)
              .values({ role: "reader", userId: created.id })
              .onConflictDoNothing();
          },
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      /**
       * The reset mail. `url` is built by Better Auth from `baseURL`, so the link points at the
       * deployment that sent it; the token in it is stored in `verification` and consumed once.
       *
       * A missing configuration throws rather than returning quietly: the request endpoint answers
       * the same "if this address exists" message either way (that is what keeps it from being an
       * account oracle), and Better Auth logs the error, which is where an operator sees it.
       */
      sendResetPassword: async ({ url, user }) => {
        if (transport === undefined || from === "") {
          throw new Error(
            "Password reset mail is not configured: set RESEND_API_KEY and EMAIL_FROM."
          );
        }

        await transport({
          ...passwordResetMail({ name: user.name, url }),
          from,
          to: user.email,
        });
      },
    },
    emailVerification: {
      sendVerificationEmail: async ({ url, user }) => {
        if (transport === undefined || from === "") {
          throw new Error(
            "Verification mail is not configured: set RESEND_API_KEY and EMAIL_FROM."
          );
        }

        await transport({
          from,
          to: user.email,
          ...verificationMail(url),
        });
      },
    },
    plugins: [
      twoFactor({ issuer }),
      ...(hasTurnstile
        ? [
            captcha({
              provider: "cloudflare-turnstile",
              secretKey: turnstileSecretKey,
            }),
          ]
        : []),
    ],
    rateLimit: {
      customRules: {
        "/sign-in/email": {
          max: signInMaxAttempts,
          window: SIGN_IN_WINDOW_SECONDS,
        },
        "/sign-up/email": {
          max: signUpMaxAttempts,
          window: SIGN_UP_WINDOW_SECONDS,
        },
      },
      // Off by default outside production, and the acceptance criterion has to hold everywhere.
      enabled: true,
      max: 100,
      window: 60,
    },
    secret,
  });

  // Every deployment reaches Better Auth through this handler, so the audit lives there rather than
  // in one app's route handler; see login-attempts.ts for why the hooks cannot see all refusals.
  return withLoginAttempts(auth, { db, secret });
};

export type Auth = ReturnType<typeof createAuth>;

export type Session = Auth["$Infer"]["Session"];

export const createInvitationSender =
  ({
    baseURL,
    emailFrom,
    resendApiKey,
  }: {
    baseURL: string;
    emailFrom?: string | undefined;
    resendApiKey?: string | undefined;
  }) =>
  async (email: string) => {
    if (
      emailFrom === undefined ||
      emailFrom.trim() === "" ||
      resendApiKey === undefined ||
      resendApiKey === ""
    ) {
      throw new Error(
        "Invitation mail is not configured: set RESEND_API_KEY and EMAIL_FROM."
      );
    }

    await resendSender(resendApiKey)({
      ...authorInvitationMail(new URL("/settings?invite=1", baseURL).href),
      from: emailFrom,
      to: email,
    });
  };
