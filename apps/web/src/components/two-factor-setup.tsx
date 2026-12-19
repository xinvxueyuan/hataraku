"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { QRCode } from "react-qr-code";

import { Button } from "@hataraku/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@hataraku/ui/components/card";
import { Checkbox } from "@hataraku/ui/components/checkbox";
import { Input } from "@hataraku/ui/components/input";
import { Label } from "@hataraku/ui/components/label";

import { authClient } from "#src/lib/auth-client.ts";

/** What the enable endpoint hands back, reduced to what the page renders. */
interface Enrollment {
  backupCodes: string[];
  secret: string;
  totpUri: string;
}

/** Why the state changed, so a transition confirms itself without the user guessing. */
type Feedback = "disabled" | "enabled" | null;

const CLIPBOARD_FALLBACK = "复制失败，请选中文本后按 Ctrl+C。";

const requestFailure = (error: { message?: string; statusText?: string }) =>
  error.message ?? error.statusText ?? "请求失败，请稍后再试。";

/**
 * The base32 key inside the otpauth URI is the manual-entry fallback for an authenticator that
 * cannot scan. The URI is the only place the server exposes it, so read it from there; a URI that
 * cannot be parsed leaves the page without a fallback rather than throwing during render.
 */
const readTotpSecret = (totpUri: string) => {
  try {
    return new URL(totpUri).searchParams.get("secret");
  } catch {
    return null;
  }
};

/**
 * The enabled card's backup-code rotation: ask for the password, then show the new codes once.
 */
const BackupCodeRotation = ({
  codes,
  error,
  onCancel,
  onCopy,
  onPassword,
  onSaved,
  onStart,
  onSubmit,
  password,
  pending,
  regenerating,
}: {
  codes: string[] | null;
  error: string | null;
  onCancel: () => void;
  onCopy: (codes: string[]) => void;
  onPassword: (password: string) => void;
  onSaved: () => void;
  onStart: () => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
  password: string;
  pending: boolean;
  regenerating: boolean;
}) => {
  const codesRef = useRef<HTMLDivElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const flowActiveRef = useRef(false);
  const codesTitleId = useId();

  useEffect(() => {
    if (codes !== null) {
      // A request that finishes after the user cancelled must still show the rotated codes — the
      // server already invalidated the old ones — but it must not pull focus away from the control
      // the user returned to.
      const wasActive = flowActiveRef.current;

      flowActiveRef.current = true;

      if (wasActive) {
        codesRef.current?.focus();
      }

      return;
    }

    if (regenerating) {
      flowActiveRef.current = true;
      passwordRef.current?.focus();

      return;
    }

    if (flowActiveRef.current) {
      flowActiveRef.current = false;
      startRef.current?.focus();
    }
  }, [codes, regenerating]);

  if (codes !== null) {
    return (
      <section
        aria-labelledby={codesTitleId}
        className="border-border bg-muted/40 grid gap-2 rounded-lg border p-4"
        ref={codesRef}
        tabIndex={-1}
      >
        <p className="text-sm font-medium" id={codesTitleId}>
          新的备用验证码
        </p>
        <p className="text-muted-foreground text-sm">
          旧验证码已失效。每个新验证码只能使用一次，且只显示这一次。
        </p>
        <ul
          className="grid grid-cols-2 gap-1 font-mono text-sm"
          data-testid="regenerated-backup-codes"
        >
          {codes.map((backupCode) => (
            <li className="bg-muted rounded-md px-2 py-1" key={backupCode}>
              {backupCode}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              onCopy(codes);
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            复制备用验证码
          </Button>
          <Button onClick={onSaved} size="sm" type="button">
            我已保存
          </Button>
        </div>
      </section>
    );
  }

  if (regenerating) {
    return (
      <form
        className="border-destructive/40 grid gap-4 rounded-lg border p-4"
        onSubmit={onSubmit}
      >
        <div className="grid gap-1">
          <p className="text-sm font-medium">重新生成备用验证码？</p>
          <p className="text-muted-foreground text-sm">
            现有备用验证码会立即失效。请保存好新的一组，它们只显示这一次。
          </p>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="regenerate-password">密码</Label>
          <Input
            autoComplete="current-password"
            id="regenerate-password"
            onChange={(event) => {
              onPassword(event.target.value);
            }}
            ref={passwordRef}
            required
            type="password"
            value={password}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onCancel} type="button" variant="outline">
            取消
          </Button>
          <Button disabled={pending} type="submit" variant="destructive">
            确认重新生成
          </Button>
        </div>
        {error === null ? null : (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        )}
      </form>
    );
  }

  return (
    <Button onClick={onStart} ref={startRef} type="button" variant="outline">
      重新生成备用验证码
    </Button>
  );
};

export const TwoFactorSetup = ({
  enabled: initialEnabled,
}: {
  enabled: boolean;
}) => {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [savedBackupCodes, setSavedBackupCodes] = useState(false);
  const [disabling, setDisabling] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const [regeneratedCodes, setRegeneratedCodes] = useState<string[] | null>(
    null
  );

  const [feedback, setFeedback] = useState<Feedback>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [verifyProblem, setVerifyProblem] = useState<string | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const disablePasswordRef = useRef<HTMLInputElement>(null);
  const disabledFeedbackRef = useRef<HTMLOutputElement>(null);
  const enabledFeedbackRef = useRef<HTMLOutputElement>(null);
  const enrollmentHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (enrollment !== null) {
      enrollmentHeadingRef.current?.focus();
    }
  }, [enrollment]);

  useEffect(() => {
    if (disabling) {
      disablePasswordRef.current?.focus();
    }
  }, [disabling]);

  useEffect(() => {
    if (feedback === "enabled") {
      enabledFeedbackRef.current?.focus();
    } else if (feedback === "disabled") {
      disabledFeedbackRef.current?.focus();
    }
  }, [feedback]);

  const startEnrollment = useMutation({
    mutationFn: async (accountPassword: string) => {
      const { data, error } = await authClient.twoFactor.enable({
        password: accountPassword,
      });

      if (error) {
        throw new Error(requestFailure(error));
      }

      if (data.method !== "totp") {
        throw new Error("服务端没有返回验证器密钥。");
      }

      const secret = readTotpSecret(data.totpURI);

      if (secret === null) {
        throw new Error("服务端返回的验证器链接缺少密钥。");
      }

      return { backupCodes: data.backupCodes, secret, totpUri: data.totpURI };
    },
    onSuccess: (data) => {
      setEnrollment(data);
      setPassword("");
    },
  });

  const finishEnrollment = useMutation({
    mutationFn: async (totpCode: string) => {
      const { error } = await authClient.twoFactor.verifyTotp({
        code: totpCode,
      });

      if (error) {
        throw new Error(requestFailure(error));
      }
    },
    onSuccess: () => {
      setEnrollment(null);
      setCode("");
      setSavedBackupCodes(false);
      setEnabled(true);
      setFeedback("enabled");
    },
  });

  const disable = useMutation({
    mutationFn: async (accountPassword: string) => {
      const { error } = await authClient.twoFactor.disable({
        password: accountPassword,
      });

      if (error) {
        throw new Error(requestFailure(error));
      }
    },
    onSuccess: () => {
      setEnabled(false);
      setDisabling(false);
      setPassword("");
      setFeedback("disabled");
    },
  });

  const regenerate = useMutation({
    mutationFn: async (accountPassword: string) => {
      const { data, error } = await authClient.twoFactor.generateBackupCodes({
        password: accountPassword,
      });

      if (error) {
        throw new Error(requestFailure(error));
      }

      if (data.backupCodes.length === 0) {
        throw new Error("服务端没有返回备用验证码。");
      }

      return data.backupCodes;
    },
    onSuccess: (backupCodes) => {
      setRegeneratedCodes(backupCodes);
      setRegenerating(false);
      setPassword("");
    },
  });

  const copy = async (text: string, confirmation: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(confirmation);
    } catch {
      setCopied(CLIPBOARD_FALLBACK);
    }
  };

  const handleStart = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    startEnrollment.mutate(password);
  };

  const handleVerify = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setVerifyProblem(null);

    if (!savedBackupCodes) {
      setVerifyProblem("请先确认已经保存备用验证码。");
      window.requestAnimationFrame(() => {
        const backupConfirmation = document.querySelector(
          "#backup-codes-saved"
        );

        if (backupConfirmation instanceof HTMLElement) {
          backupConfirmation.focus();
        }
      });

      return;
    }

    if (code.length !== 6) {
      setVerifyProblem("验证码需要 6 位数字。");
      codeRef.current?.focus();

      return;
    }

    finishEnrollment.mutate(code);
  };

  const handleDisable = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    disable.mutate(password);
  };

  const handleRegenerate = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    regenerate.mutate(password);
  };

  if (enrollment !== null) {
    return (
      <Card>
        <CardHeader>
          <CardTitle ref={enrollmentHeadingRef} tabIndex={-1}>
            扫描二维码
          </CardTitle>
          <CardDescription>
            使用验证器应用扫描二维码，也可以手动输入密钥。验证码每 30
            秒更新一次。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6">
            <div className="flex justify-center">
              {/* A camera needs a light quiet zone, so the code keeps its own background in every theme. */}
              <div className="bg-button-white p-3" data-testid="totp-qr">
                <QRCode
                  level="M"
                  size={192}
                  title="两步验证二维码"
                  value={enrollment.totpUri}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <p className="text-sm font-medium">
                无法扫描？手动输入这串密钥。
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <code
                  className="bg-muted rounded-md px-2 py-1 font-mono text-sm break-all"
                  data-testid="totp-secret"
                >
                  {enrollment.secret}
                </code>
                <Button
                  onClick={() => {
                    void copy(enrollment.secret, "密钥已复制。");
                  }}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  复制密钥
                </Button>
              </div>
            </div>
            <div className="grid gap-2">
              <p className="text-sm font-medium">备用验证码</p>
              <p className="text-muted-foreground text-sm">
                每个验证码只能使用一次，且只在这里显示一次。请保存到安全位置。
              </p>
              <ul
                className="grid grid-cols-2 gap-1 font-mono text-sm"
                data-testid="backup-codes"
              >
                {enrollment.backupCodes.map((backupCode) => (
                  <li
                    className="bg-muted rounded-md px-2 py-1"
                    key={backupCode}
                  >
                    {backupCode}
                  </li>
                ))}
              </ul>
              <Button
                onClick={() => {
                  void copy(
                    enrollment.backupCodes.join("\n"),
                    "备用验证码已复制。"
                  );
                }}
                size="sm"
                type="button"
                variant="outline"
              >
                复制备用验证码
              </Button>
              <div className="mt-2 flex items-center gap-2">
                <Checkbox
                  aria-label="我已保存备用验证码"
                  checked={savedBackupCodes}
                  id="backup-codes-saved"
                  onCheckedChange={(checked) => {
                    setVerifyProblem(null);
                    setSavedBackupCodes(checked);
                  }}
                />
                <Label htmlFor="backup-codes-saved">
                  我已保存这些备用验证码
                </Label>
              </div>
            </div>
            <form className="grid gap-4" onSubmit={handleVerify}>
              <div className="grid gap-2">
                <Label htmlFor="two-factor-code">验证码</Label>
                <Input
                  aria-describedby={
                    verifyProblem === null ? undefined : "two-factor-code-error"
                  }
                  aria-invalid={verifyProblem !== null}
                  autoComplete="one-time-code"
                  id="two-factor-code"
                  inputMode="numeric"
                  maxLength={6}
                  onChange={(event) => {
                    setVerifyProblem(null);
                    setCode(event.target.value);
                  }}
                  pattern="[0-9]{6}"
                  placeholder="123456"
                  required
                  ref={codeRef}
                  value={code}
                />
              </div>
              <Button disabled={finishEnrollment.isPending} type="submit">
                开启两步验证
              </Button>
              {verifyProblem === null ? null : (
                <p
                  className="text-destructive text-sm"
                  id="two-factor-code-error"
                  role="alert"
                >
                  {verifyProblem}
                </p>
              )}
              {finishEnrollment.isError && (
                <p className="text-destructive text-sm" role="alert">
                  {finishEnrollment.error.message}
                </p>
              )}
            </form>
            {copied === null ? null : (
              <output className="text-muted-foreground text-sm">
                {copied}
              </output>
            )}
            <Button
              onClick={() => {
                setEnrollment(null);
                setCode("");
                setSavedBackupCodes(false);
              }}
              type="button"
              variant="link"
            >
              取消设置
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (enabled) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>两步验证</CardTitle>
          <CardDescription>
            两步验证已开启。登录时还需要输入验证器应用中的验证码。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4">
            {feedback === "enabled" && (
              <output
                aria-live="polite"
                className="text-sm font-medium"
                ref={enabledFeedbackRef}
                tabIndex={-1}
              >
                两步验证已开启。
              </output>
            )}
            <BackupCodeRotation
              codes={regeneratedCodes}
              error={regenerate.isError ? regenerate.error.message : null}
              onCancel={() => {
                setRegenerating(false);
                setPassword("");
              }}
              onCopy={(codes) => {
                void copy(codes.join("\n"), "备用验证码已复制。");
              }}
              onPassword={setPassword}
              onSaved={() => {
                setRegeneratedCodes(null);
              }}
              onStart={() => {
                setRegenerating(true);
                setPassword("");
              }}
              onSubmit={handleRegenerate}
              password={password}
              pending={regenerate.isPending}
              regenerating={regenerating}
            />
            {disabling ? (
              <form
                className="border-destructive/40 grid gap-4 rounded-lg border p-4"
                onSubmit={handleDisable}
              >
                <div className="grid gap-1">
                  <p className="text-sm font-medium">关闭两步验证？</p>
                  <p className="text-muted-foreground text-sm">
                    关闭后只凭密码就能登录，现有备用验证码也会失效。请输入密码确认。
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="disable-password">密码</Label>
                  <Input
                    autoComplete="current-password"
                    id="disable-password"
                    onChange={(event) => {
                      setPassword(event.target.value);
                    }}
                    ref={disablePasswordRef}
                    required
                    type="password"
                    value={password}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() => {
                      setDisabling(false);
                      setPassword("");
                    }}
                    type="button"
                    variant="outline"
                  >
                    保留两步验证
                  </Button>
                  <Button
                    disabled={disable.isPending}
                    type="submit"
                    variant="destructive"
                  >
                    确认关闭
                  </Button>
                </div>
                {disable.isError && (
                  <p className="text-destructive text-sm" role="alert">
                    {disable.error.message}
                  </p>
                )}
              </form>
            ) : (
              <Button
                onClick={() => {
                  setDisabling(true);
                  setPassword("");
                }}
                type="button"
                variant="outline"
              >
                关闭两步验证
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>两步验证</CardTitle>
        <CardDescription>
          两步验证尚未开启。绑定验证器应用后，即使密码泄露也不能单独登录。
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4">
          {feedback === "disabled" && (
            <output
              aria-live="polite"
              className="text-sm font-medium"
              ref={disabledFeedbackRef}
              tabIndex={-1}
            >
              两步验证已关闭。
            </output>
          )}
          <form className="grid gap-4" onSubmit={handleStart}>
            <div className="grid gap-2">
              <Label htmlFor="two-factor-password">密码</Label>
              <Input
                autoComplete="current-password"
                id="two-factor-password"
                onChange={(event) => {
                  setPassword(event.target.value);
                }}
                required
                type="password"
                value={password}
              />
            </div>
            <Button disabled={startEnrollment.isPending} type="submit">
              绑定验证器应用
            </Button>
            {startEnrollment.isError && (
              <p className="text-destructive text-sm" role="alert">
                {startEnrollment.error.message}
              </p>
            )}
          </form>
        </div>
      </CardContent>
    </Card>
  );
};
