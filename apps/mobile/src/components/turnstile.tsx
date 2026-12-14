import { useState } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview/lib/WebView";

import { Button } from "#src/components/ui/button.tsx";
import { Text } from "#src/components/ui/text.tsx";
import { apiUrl } from "#src/env.ts";
import { parseTurnstileMessage } from "#src/lib/turnstile-message.ts";

const webOrigin = new URL(apiUrl).origin;

export interface CaptchaState {
  disabled: boolean;
  failed: boolean;
  token: string;
}

/**
 * The native face of the same Turnstile the web form uses.
 *
 * Cloudflare binds a widget to an allowlisted origin, and a bare WebView has none. The app instead
 * loads the site's `/turnstile` document, whose origin is allowlisted, and receives the token over
 * `ReactNativeWebView`. The document URL carries the attempt so a consumed token is never reused.
 */
export const Turnstile = ({
  attempt,
  onChange,
}: {
  attempt: number;
  onChange: (state: CaptchaState) => void;
}) => {
  const [failed, setFailed] = useState(false);

  const fail = () => {
    setFailed(true);
    onChange({ disabled: false, failed: true, token: "" });
  };

  if (failed) {
    return (
      <View className="border-border bg-card gap-2 rounded-xl border p-3">
        <Text className="text-muted-foreground text-sm">
          人机验证没有加载出来。
        </Text>
        <Button
          label="重新加载验证"
          onPress={() => {
            setFailed(false);
            onChange({ disabled: false, failed: false, token: "" });
          }}
          variant="outline"
        />
      </View>
    );
  }

  return (
    <View className="border-border bg-card h-20 overflow-hidden rounded-xl border">
      <WebView
        accessibilityLabel="人机验证"
        domStorageEnabled
        javaScriptEnabled
        onError={fail}
        onHttpError={fail}
        onMessage={(event) => {
          const message = parseTurnstileMessage(event.nativeEvent.data);

          if (message === null) {
            return;
          }

          if (message.type === "disabled") {
            onChange({ disabled: true, failed: false, token: "" });

            return;
          }

          if (message.type === "token") {
            setFailed(false);
            onChange({ disabled: false, failed: false, token: message.token });

            return;
          }

          if (message.type === "failed") {
            fail();

            return;
          }

          onChange({ disabled: false, failed: false, token: "" });
        }}
        originWhitelist={[`${webOrigin}/*`]}
        setSupportMultipleWindows={false}
        sharedCookiesEnabled
        source={{ uri: `${apiUrl}/turnstile?attempt=${attempt}` }}
        thirdPartyCookiesEnabled
      />
    </View>
  );
};
