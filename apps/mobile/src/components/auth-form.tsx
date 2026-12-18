import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";

import { Turnstile } from "#src/components/turnstile.tsx";
import type { CaptchaState } from "#src/components/turnstile.tsx";
import { Button } from "#src/components/ui/button.tsx";
import { Input } from "#src/components/ui/input.tsx";
import { Text } from "#src/components/ui/text.tsx";
import { apiUrl } from "#src/env.ts";
import {
  authClient,
  setTwoFactorRequiredHandler,
} from "#src/lib/auth-client.ts";
import { readableAuthFailure } from "#src/lib/auth-error.ts";
import { openPortalUrl } from "#src/lib/browser.ts";
import { portalUrl } from "#src/lib/portal-home.ts";

type Step = "credentials" | "two-factor";

const TwoFactorStep = ({
  code,
  error,
  isPending,
  onBack,
  onCodeChange,
  onSubmit,
  onToggleBackup,
  useBackupCode,
}: {
  code: string;
  error: string | null;
  isPending: boolean;
  onBack: () => void;
  onCodeChange: (code: string) => void;
  onSubmit: (code: string) => void;
  onToggleBackup: () => void;
  useBackupCode: boolean;
}) => (
  <View className="gap-3">
    <View className="mb-3 gap-1.5">
      <Text className="text-3xl font-bold tracking-tight">两步验证</Text>
      <View
        accessibilityElementsHidden
        className="bg-highlight h-1 w-14 rounded-full"
        importantForAccessibility="no-hide-descendants"
      />
      <Text className="text-muted-foreground">
        {useBackupCode
          ? "输入注册两步验证时保存的备用验证码。"
          : "输入验证器应用中的六位验证码。"}
      </Text>
    </View>
    <Input
      accessibilityLabel={useBackupCode ? "备用验证码" : "验证码"}
      autoCapitalize="none"
      autoComplete="one-time-code"
      keyboardType={useBackupCode ? "default" : "number-pad"}
      maxLength={useBackupCode ? undefined : 6}
      onChangeText={onCodeChange}
      placeholder={useBackupCode ? "备用验证码" : "123456"}
      value={code}
    />
    {error === null ? null : <Text className="text-destructive">{error}</Text>}
    <Button
      disabled={isPending || code.trim() === ""}
      label="验证"
      onPress={() => {
        onSubmit(code.trim());
      }}
    />
    <Button
      disabled={isPending}
      label={useBackupCode ? "使用验证器验证码" : "使用备用验证码"}
      onPress={onToggleBackup}
      variant="outline"
    />
    <Button
      disabled={isPending}
      label="返回登录"
      onPress={onBack}
      variant="outline"
    />
  </View>
);

export const AuthForm = () => {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [step, setStep] = useState<Step>("credentials");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [useBackupCode, setUseBackupCode] = useState(false);

  const [captcha, setCaptcha] = useState<CaptchaState>({
    disabled: false,
    failed: false,
    token: "",
  });

  const [captchaAttempt, setCaptchaAttempt] = useState(0);

  const renewCaptcha = () => {
    setCaptcha({ disabled: false, failed: false, token: "" });
    setCaptchaAttempt((attempt) => attempt + 1);
  };

  const { error, isPending, mutate, reset } = useMutation({
    mutationFn: async () => {
      const fetchOptions =
        captcha.token === ""
          ? undefined
          : { headers: { "x-captcha-response": captcha.token } };

      const result =
        mode === "sign-in"
          ? await authClient.signIn.email({ email, fetchOptions, password })
          : await authClient.signUp.email({
              email,
              fetchOptions,
              name,
              password,
            });

      if (result.error) {
        throw new Error(readableAuthFailure(result.error));
      }
    },
    // A captcha token is consumed by every credential attempt, including one that starts 2FA.
    onError: renewCaptcha,
    onSuccess: renewCaptcha,
  });

  const canSubmit =
    email.trim() !== "" &&
    password !== "" &&
    (mode === "sign-in" || name.trim() !== "") &&
    (captcha.disabled || captcha.token !== "");

  const verify = useMutation({
    mutationFn: async (submitted: string) => {
      const { error: verifyFailure } = useBackupCode
        ? await authClient.twoFactor.verifyBackupCode({ code: submitted })
        : await authClient.twoFactor.verifyTotp({ code: submitted });

      if (verifyFailure) {
        throw new Error(verifyFailure.message ?? verifyFailure.statusText);
      }
    },
    onSuccess: () => {
      setStep("credentials");
      setCode("");
      setUseBackupCode(false);
    },
  });

  useEffect(() => {
    setTwoFactorRequiredHandler(() => {
      setStep("two-factor");
      setCode("");
    });

    return () => {
      setTwoFactorRequiredHandler(undefined);
    };
  }, []);

  if (step === "two-factor") {
    return (
      <TwoFactorStep
        code={code}
        error={verify.error?.message ?? null}
        isPending={verify.isPending}
        onBack={() => {
          setStep("credentials");
          setCode("");
          setUseBackupCode(false);
          verify.reset();
        }}
        onCodeChange={(value) => {
          setCode(value);
          verify.reset();
        }}
        onSubmit={(submitted) => {
          verify.mutate(submitted);
        }}
        onToggleBackup={() => {
          setUseBackupCode(!useBackupCode);
          setCode("");
          verify.reset();
        }}
        useBackupCode={useBackupCode}
      />
    );
  }

  return (
    <View className="gap-3">
      <View className="mb-3 gap-1.5">
        <Text className="text-3xl font-bold tracking-tight">
          {mode === "sign-in" ? "登录" : "创建账号"}
        </Text>
        <View
          accessibilityElementsHidden
          className="bg-highlight h-1 w-14 rounded-full"
          importantForAccessibility="no-hide-descendants"
        />
        <Text className="text-muted-foreground">
          {mode === "sign-in"
            ? "使用邮箱和密码继续。"
            : "使用邮箱和密码创建账号。"}
        </Text>
      </View>
      {mode === "sign-up" && (
        <Input
          accessibilityLabel="姓名"
          autoComplete="name"
          onChangeText={setName}
          placeholder="姓名"
          value={name}
        />
      )}
      <Input
        accessibilityLabel="邮箱"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        onChangeText={setEmail}
        placeholder="邮箱"
        value={email}
      />
      <Input
        accessibilityLabel="密码"
        autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
        onChangeText={setPassword}
        placeholder="密码"
        secureTextEntry
        value={password}
      />
      {mode === "sign-in" ? (
        <Pressable
          accessibilityRole="link"
          className="min-h-11 justify-center self-end rounded-lg px-1 active:opacity-60"
          onPress={() => {
            void openPortalUrl(portalUrl(apiUrl, "/forgot-password"));
          }}
        >
          <Text className="text-ring text-sm font-medium underline">
            忘记密码？
          </Text>
        </Pressable>
      ) : null}
      <Turnstile attempt={captchaAttempt} onChange={setCaptcha} />
      {error !== null && (
        <Text className="text-destructive">{error.message}</Text>
      )}
      <Button
        disabled={isPending || !canSubmit}
        label={mode === "sign-in" ? "登录" : "注册"}
        onPress={() => {
          mutate();
        }}
      />
      <Button
        disabled={isPending}
        label={mode === "sign-in" ? "没有账号？注册" : "已有账号？登录"}
        onPress={() => {
          reset();
          setMode(mode === "sign-in" ? "sign-up" : "sign-in");
          renewCaptcha();
        }}
        variant="outline"
      />
    </View>
  );
};
