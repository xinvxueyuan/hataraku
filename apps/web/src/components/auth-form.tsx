"use client";

import { useMutation } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { SubmitEvent } from "react";

import { Button } from "@hataraku/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@hataraku/ui/components/card";
import { Input } from "@hataraku/ui/components/input";
import { Label } from "@hataraku/ui/components/label";

import { focusRing } from "#src/components/focus-ring.ts";
import { client } from "#src/lib/api.ts";
import {
  authClient,
  setTwoFactorRequiredHandler,
} from "#src/lib/auth-client.ts";
import { turnstileSiteKey } from "#src/lib/turnstile.ts";

import { FormFailure } from "./admin-form-parts.tsx";
import { TurnstileWidget } from "./turnstile-widget.tsx";

type Mode = "sign-in" | "sign-up";

/** The credential form, then the second factor once Better Auth asks for it. */
type Step = "credentials" | "two-factor";

const copy = {
  "sign-in": {
    description: "使用邮箱和密码继续。",
    submit: "登录",
    switchLabel: "没有账号？注册",
    title: "登录",
  },
  "sign-up": {
    description: "使用邮箱和密码创建账号。",
    submit: "注册",
    switchLabel: "已有账号？登录",
    title: "创建账号",
  },
} as const;

const formValue = (form: FormData, name: string) => {
  const value = form.get(name);

  if (value === null || value instanceof File) {
    return "";
  }

  return value;
};

/**
 * The captcha plugin reads this header; an absent token is fine when the server has no secret.
 */
const captchaHeaders = (token: string) =>
  token === "" ? undefined : { "x-captcha-response": token };

const readableAuthFailure = (error: {
  code?: string;
  message?: string;
  statusText?: string;
}) => {
  if (
    error.code === "INVALID_EMAIL_OR_PASSWORD" ||
    /invalid email or password/iu.test(error.message ?? "")
  ) {
    return "邮箱或密码不正确。";
  }

  if (error.code === "USER_ALREADY_EXISTS") {
    return "这个邮箱已经注册，请直接登录。";
  }

  return error.message ?? error.statusText ?? "操作失败，请稍后再试。";
};

const defaultLanding = async (): Promise<Route> => {
  try {
    const { role } = await client.authors.me();

    return role === "reader" ? "/settings" : "/settings/admin";
  } catch (error) {
    console.error("Could not resolve the login landing route", error);

    return "/settings";
  }
};

export const AuthForm = ({
  minPasswordLength,
  nonce,
  redirectTo,
}: {
  /** The floor `packages/auth` enforces, so the browser does not accept a password the API refuses. */
  minPasswordLength: number;
  nonce?: string;
  redirectTo?: Route;
}) => {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [step, setStep] = useState<Step>("credentials");
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaAttempt, setCaptchaAttempt] = useState(0);
  const [useBackupCode, setUseBackupCode] = useState(false);
  // Set by the plugin callback while a second factor is pending; the credential mutation must not
  // navigate away from /login in that case, because the visitor has no session yet.
  const secondFactorRequested = useRef(false);
  const text = copy[mode];

  const renewCaptcha = () => {
    setCaptchaToken("");
    setCaptchaAttempt((attempt) => attempt + 1);
  };

  const finish = async () => {
    const destination = redirectTo ?? (await defaultLanding());

    router.push(destination);
    router.refresh();
  };

  const {
    error: mutationError,
    isError: isMutationError,
    isPending,
    mutate,
    reset: resetMutation,
  } = useMutation({
    mutationFn: async (form: FormData) => {
      const email = formValue(form, "email");
      const password = formValue(form, "password");
      const headers = captchaHeaders(captchaToken);
      const fetchOptions = headers === undefined ? undefined : { headers };

      if (mode === "sign-in") {
        const { error } = await authClient.signIn.email({
          email,
          fetchOptions,
          password,
        });

        if (error) {
          throw new Error(readableAuthFailure(error));
        }

        return;
      }

      const { error } = await authClient.signUp.email({
        email,
        fetchOptions,
        name: formValue(form, "name"),
        password,
      });

      if (error) {
        throw new Error(readableAuthFailure(error));
      }
    },
    // Siteverify consumes the token on every attempt, including one that starts 2FA.
    onError: renewCaptcha,
    onSuccess: async () => {
      if (secondFactorRequested.current) {
        renewCaptcha();

        return;
      }

      await finish();
    },
  });

  const verify = useMutation({
    mutationFn: async (form: FormData) => {
      const code = formValue(form, "code");

      const { error } = useBackupCode
        ? await authClient.twoFactor.verifyBackupCode({ code })
        : await authClient.twoFactor.verifyTotp({ code });

      if (error) {
        throw new Error(error.message ?? error.statusText);
      }
    },
    onSuccess: async () => {
      secondFactorRequested.current = false;
      await finish();
    },
  });

  const signOut = useMutation({
    mutationFn: async () => {
      // Better Auth's sign-out is a POST; a GET never ends the session.
      const { error } = await authClient.signOut();

      if (error) {
        throw new Error(error.message ?? error.statusText);
      }
    },
    onSuccess: () => {
      secondFactorRequested.current = false;
      setStep("credentials");
      setMode("sign-in");
      renewCaptcha();
    },
  });

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    mutate(new FormData(event.currentTarget));
  };

  const handleVerify = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    verify.mutate(new FormData(event.currentTarget));
  };

  // The second factor is reported through the plugin callback, not the sign-in response.
  useEffect(() => {
    setTwoFactorRequiredHandler(() => {
      secondFactorRequested.current = true;
      setStep("two-factor");
    });

    return () => {
      setTwoFactorRequiredHandler(undefined);
    };
  }, []);

  if (step === "two-factor") {
    return (
      <Card className="mx-auto w-full max-w-sm">
        <CardHeader>
          <CardTitle as="h1">两步验证</CardTitle>
          <CardDescription>
            {useBackupCode
              ? "输入注册两步验证时保存的备用验证码。"
              : "输入验证器应用中的六位验证码。"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4"
            onInput={() => {
              verify.reset();
            }}
            onSubmit={handleVerify}
          >
            <div className="grid gap-2">
              <Label htmlFor="code">
                {useBackupCode ? "备用验证码" : "验证码"}
              </Label>
              <Input
                autoComplete="one-time-code"
                id="code"
                inputMode={useBackupCode ? "text" : "numeric"}
                name="code"
                required
                type="text"
              />
            </div>
            <FormFailure
              message={verify.isError ? verify.error.message : null}
            />
            <Button disabled={verify.isPending} type="submit">
              验证
            </Button>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                onClick={() => {
                  setUseBackupCode(!useBackupCode);
                }}
                type="button"
                variant="link"
              >
                {useBackupCode ? "使用验证器验证码" : "使用备用验证码"}
              </Button>
              {/* Without this the second factor is a dead end: the dashboard needs a verified
                  session, so a user who cannot produce a code has nowhere to go. */}
              <Button
                disabled={signOut.isPending}
                onClick={() => {
                  signOut.mutate();
                }}
                type="button"
                variant="outline"
              >
                退出登录
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mx-auto w-full max-w-sm">
      <CardHeader>
        <CardTitle as="h1">{text.title}</CardTitle>
        <CardDescription>{text.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onInput={() => {
            resetMutation();
          }}
          onSubmit={handleSubmit}
        >
          {mode === "sign-up" && (
            <div className="grid gap-2">
              <Label htmlFor="name">姓名</Label>
              <Input autoComplete="name" id="name" name="name" required />
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="email">邮箱</Label>
            <Input
              autoComplete="email"
              id="email"
              name="email"
              required
              type="email"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">密码</Label>
            <Input
              autoComplete={
                mode === "sign-in" ? "current-password" : "new-password"
              }
              id="password"
              // Only sign-up creates a password; signing in must accept whatever an older account
              // already has, and the server checks the ceiling on both paths.
              minLength={mode === "sign-up" ? minPasswordLength : undefined}
              name="password"
              required
              type="password"
            />
          </div>
          {mode === "sign-in" ? (
            <Link
              className={`${focusRing} text-muted-foreground hover:text-ring rounded-sm text-right text-sm underline-offset-4 hover:underline`}
              href="/forgot-password"
            >
              忘记密码？
            </Link>
          ) : null}
          {turnstileSiteKey === "" ? null : (
            <TurnstileWidget
              nonce={nonce}
              onToken={setCaptchaToken}
              resetSignal={captchaAttempt}
            />
          )}
          <FormFailure
            message={isMutationError ? mutationError.message : null}
          />
          <Button disabled={isPending} type="submit">
            {text.submit}
          </Button>
          <Button
            onClick={() => {
              resetMutation();
              setMode(mode === "sign-in" ? "sign-up" : "sign-in");
              renewCaptcha();
            }}
            type="button"
            variant="link"
          >
            {text.switchLabel}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};
