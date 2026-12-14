import { z } from "zod";

const messageSchema = z.discriminatedUnion("type", [
  z.object({ token: z.string().min(1), type: z.literal("token") }),
  z.object({ type: z.literal("disabled") }),
  z.object({ type: z.literal("failed") }),
  z.object({ type: z.literal("reset") }),
]);

export type TurnstileMessage = z.infer<typeof messageSchema>;

/** Parses a message from the captcha WebView; anything unexpected is ignored. */
export const parseTurnstileMessage = (raw: string): TurnstileMessage | null => {
  try {
    const parsed = messageSchema.safeParse(JSON.parse(raw));

    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};
