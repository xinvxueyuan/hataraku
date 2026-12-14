import { createHmac } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

/**
 * A minimal RFC 6238 TOTP generator for the e2e suite.
 *
 * The suite reads the base32 secret the enrollment screen prints and turns it into the same
 * six-digit code an authenticator app would, so the sign-in journey can be exercised without a
 * second device or a test-only server endpoint.
 */

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const DIGITS = 6;
const PERIOD_SECONDS = 30;

const decodeBase32 = (secret: string): Buffer => {
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;

  for (const character of secret.replace(/[=]+$/u, "").toUpperCase()) {
    const index = ALPHABET.indexOf(character);

    if (index === -1) {
      throw new Error(`Invalid base32 character: ${character}`);
    }

    value = value * 32 + index;
    bits += 5;

    while (bits >= 8) {
      bits -= 8;
      bytes.push(Math.floor(value / 2 ** bits) % 256);
      value %= 2 ** bits;
    }
  }

  return Buffer.from(bytes);
};

const totp = (secret: string, atMs = Date.now()): string => {
  const counter = Math.floor(atMs / 1000 / PERIOD_SECONDS);
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));

  const digest = createHmac("sha1", decodeBase32(secret))
    .update(message)
    .digest();

  const offset = (digest.at(-1) ?? 0) % 16;

  const binary =
    ((digest[offset] ?? 0) % 128) * 2 ** 24 +
    (digest[offset + 1] ?? 0) * 2 ** 16 +
    (digest[offset + 2] ?? 0) * 2 ** 8 +
    (digest[offset + 3] ?? 0);

  return String(binary % 10 ** DIGITS).padStart(DIGITS, "0");
};

/**
 * Generates a code that will still be valid after the UI has filled the form and submitted it.
 * When the current window is nearly over, it waits for the next one instead of racing it.
 */
export const freshTotp = async (
  secret: string,
  minSecondsLeft = 15
): Promise<string> => {
  const secondsLeft = PERIOD_SECONDS - ((Date.now() / 1000) % PERIOD_SECONDS);

  if (secondsLeft < minSecondsLeft) {
    await sleep((secondsLeft + 0.2) * 1000);
  }

  return totp(secret);
};
