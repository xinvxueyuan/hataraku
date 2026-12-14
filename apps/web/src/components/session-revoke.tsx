"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ConfirmDeleteButton } from "#src/components/admin-form-parts.tsx";
import { authClient } from "#src/lib/auth-client.ts";

/**
 * Ends every session except the one serving this request.
 *
 * Better Auth scopes `revokeOtherSessions` to the caller, so the page does not pass an id. The
 * server component renders the refreshed list after `router.refresh()`, which is the confirmation
 * that the other rows are gone.
 */
export const SessionRevoke = () => {
  const router = useRouter();
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  const revoke = async () => {
    setFailure(null);
    setPending(true);

    try {
      const { error } = await authClient.revokeOtherSessions();

      setPending(false);

      if (error) {
        setFailure(error.message ?? "退出失败，请稍后再试。");

        return;
      }

      setDone(true);
      router.refresh();
    } catch {
      setPending(false);
      setFailure("退出失败，请稍后再试。");
    }
  };

  return (
    <div className="flex flex-col items-end gap-1.5">
      <ConfirmDeleteButton
        confirmLabel="确认退出"
        disabled={pending}
        label="退出其他会话"
        onConfirm={() => {
          void revoke();
        }}
        size="sm"
        variant="outline"
      />
      {done ? (
        <output className="text-muted-foreground text-xs">
          已退出其他会话。
        </output>
      ) : null}
      {failure === null ? null : (
        <p className="text-destructive text-xs" role="alert">
          {failure}
        </p>
      )}
    </div>
  );
};
