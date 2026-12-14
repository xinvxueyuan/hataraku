import { describe, expect, it } from "vite-plus/test";

import { parseTurnstileMessage } from "#src/lib/turnstile-message.ts";

describe(parseTurnstileMessage, () => {
  it("parses the captcha bridge messages it sends", () => {
    expect(parseTurnstileMessage('{"type":"disabled"}')).toStrictEqual({
      type: "disabled",
    });
    expect(parseTurnstileMessage('{"type":"failed"}')).toStrictEqual({
      type: "failed",
    });
    expect(parseTurnstileMessage('{"type":"reset"}')).toStrictEqual({
      type: "reset",
    });
    expect(
      parseTurnstileMessage('{"type":"token","token":"abc"}')
    ).toStrictEqual({ token: "abc", type: "token" });
  });

  it("ignores malformed or unknown captcha messages", () => {
    expect(parseTurnstileMessage("not json")).toBeNull();
    expect(parseTurnstileMessage('{"type":"token"}')).toBeNull();
    expect(parseTurnstileMessage('{"type":"token","token":""}')).toBeNull();
    expect(parseTurnstileMessage('{"type":"other"}')).toBeNull();
  });
});
