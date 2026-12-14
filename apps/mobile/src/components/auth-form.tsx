import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { Turnstile } from "#src/components/turnstile.tsx";
import type { CaptchaState } from "#src/components/turnstile.tsx";
import { Button } from "#src/components/ui/button.tsx";
import { Input } from "#src/components/ui/input.tsx";
import { Text } from "#src/components/ui/text.tsx";
import {
  authClient,
  setTwoFactorRequiredHandler,
} from "#src/lib/auth-client.ts";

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
    <View className="mb-3 gap-1">
      <Text className="text-3xl font-semibold tracking-tight">
        Two-factor authentication
      </Text>
      <Text className="text-muted-foreground">
        {useBackupCode
          ? "Enter one of the backup codes you saved when you enabled two-factor authentication."
          : "Enter the 6-digit code from your authenticator app."}
      </Text>
    </View>
    <Input
      accessibilityLabel={useBackupCode ? "Backup code" : "Authenticator code"}
      autoCapitalize="none"
      autoComplete="one-time-code"
      keyboardType={useBackupCode ? "default" : "number-pad"}
      maxLength={useBackupCode ? undefined : 6}
      onChangeText={onCodeChange}
      placeholder={useBackupCode ? "Backup code" : "123456"}
      value={code}
    />
    {error === null ? null : <Text className="text-destructive">{error}</Text>}
    <Button
      disabled={isPending || code.trim() === ""}
      label="Verify"
      onPress={() => {
        onSubmit(code.trim());
      }}
    />
    <Button
      disabled={isPending}
      label={useBackupCode ? "Use authenticator code" : "Use a backup code"}
      onPress={onToggleBackup}
      variant="outline"
    />
    <Button
      disabled={isPending}
      label="Back to sign in"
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
        throw new Error(result.error.message ?? result.error.statusText);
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
      <View className="mb-3 gap-1">
        <Text className="text-3xl font-semibold tracking-tight">
          {mode === "sign-in" ? "Welcome back" : "Create your account"}
        </Text>
        <Text className="text-muted-foreground">
          {mode === "sign-in"
            ? "Sign in with your email and password."
            : "Sign up with your email and a password."}
        </Text>
      </View>
      {mode === "sign-up" && (
        <Input
          accessibilityLabel="Name"
          autoComplete="name"
          onChangeText={setName}
          placeholder="Name"
          value={name}
        />
      )}
      <Input
        accessibilityLabel="Email"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        onChangeText={setEmail}
        placeholder="Email"
        value={email}
      />
      <Input
        accessibilityLabel="Password"
        autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
        onChangeText={setPassword}
        placeholder="Password"
        secureTextEntry
        value={password}
      />
      <Turnstile attempt={captchaAttempt} onChange={setCaptcha} />
      {error !== null && (
        <Text className="text-destructive">{error.message}</Text>
      )}
      <Button
        disabled={isPending || !canSubmit}
        label={mode === "sign-in" ? "Sign in" : "Create account"}
        onPress={() => {
          mutate();
        }}
      />
      <Button
        disabled={isPending}
        label={
          mode === "sign-in" ? "Create an account instead" : "Sign in instead"
        }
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
