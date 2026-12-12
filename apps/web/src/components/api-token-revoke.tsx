"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@hataraku/ui/components/button";

import type { ApiTokenRecord } from "#src/components/api-token-meta.ts";
import { api } from "#src/lib/api.ts";

/** The danger action on a token's detail page; the list itself only navigates. */
export const ApiTokenRevoke = ({ token }: { token: ApiTokenRecord }) => {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const revoke = useMutation(
    api.apiTokens.revoke.mutationOptions({
      onSuccess: () => {
        setConfirming(false);
        router.push("/settings/api");
        router.refresh();
      },
    })
  );

  const closeConfirm = useCallback(() => {
    setConfirming(false);
    window.requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (confirming) {
      dialogRef.current
        ?.querySelector<HTMLButtonElement>("button[data-safe='true']")
        ?.focus();
    }
  }, [confirming]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!confirming) {
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        closeConfirm();
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [closeConfirm, confirming]);

  if (token.revokedAt !== null) {
    return (
      <p className="text-muted-foreground text-sm">
        这枚令牌已经吊销，不能再用于请求。
      </p>
    );
  }

  const titleId = `revoke-token-${token.id}`;
  const dialogId = `revoke-token-dialog-${token.id}`;

  return (
    <div className="flex flex-col gap-3">
      <Button
        aria-controls={confirming ? dialogId : undefined}
        aria-expanded={confirming}
        onClick={() => {
          setConfirming(true);
        }}
        ref={triggerRef}
        type="button"
        variant="destructive"
      >
        吊销令牌
      </Button>
      {confirming ? (
        <div
          aria-labelledby={titleId}
          className="border-destructive/40 bg-destructive/5 flex flex-col gap-3 rounded-lg border p-3"
          id={dialogId}
          ref={dialogRef}
          role="alertdialog"
          tabIndex={-1}
        >
          <p className="text-sm" id={titleId}>
            吊销「{token.name}」后它立即失效，且无法恢复。确定吗？
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              data-safe="true"
              onClick={closeConfirm}
              size="sm"
              type="button"
              variant="outline"
            >
              取消
            </Button>
            <Button
              disabled={revoke.isPending}
              onClick={() => {
                revoke.mutate({ id: token.id });
              }}
              size="sm"
              type="button"
              variant="destructive"
            >
              {revoke.isPending ? "吊销中…" : "确认吊销"}
            </Button>
          </div>
          {revoke.isError ? (
            <p className="text-destructive text-sm" role="alert">
              {revoke.error.message}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
