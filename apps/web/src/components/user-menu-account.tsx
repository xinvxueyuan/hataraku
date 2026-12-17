"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@hataraku/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@hataraku/ui/components/dropdown-menu";
import { UserRound } from "@hataraku/ui/icons";

import { QueryProvider } from "#src/components/query-provider.tsx";
import { authClient } from "#src/lib/auth-client.ts";

interface UserMenuAccountProps {
  /** Computed on the server from the write allowlist; the browser never sees the list itself. */
  isAdmin: boolean;
  user: { email: string; name: string };
}

/**
 * The signed-in account menu.
 *
 * Kept behind its own client chunk: a public reader only needs the login button, so the dropdown,
 * session mutation should not be part of the first page load.
 */
const UserMenuAccountContent = ({ isAdmin, user }: UserMenuAccountProps) => {
  const queryClient = useQueryClient();
  const [signOutFailed, setSignOutFailed] = useState(false);

  const signOut = useMutation({
    mutationFn: async () => {
      await authClient.signOut();
    },
    onError: () => {
      setSignOutFailed(true);
    },
    onMutate: () => {
      setSignOutFailed(false);
    },
    onSuccess: () => {
      queryClient.clear();

      // A soft navigation keeps the App Router's client cache: the root layout was rendered with
      // the signed-in session and its RSC payload may already be cached by a prefetch, while
      // `router.refresh()` races with the push and can refresh the page being left. The header can
      // therefore keep showing the old user even though the cookie is gone. A document navigation
      // discards that cache; every server component re-reads the session, which is already cleared.
      window.location.assign("/");
    },
  });

  let signOutLabel = "退出登录";

  if (signOut.isPending) {
    signOutLabel = "正在退出…";
  } else if (signOutFailed) {
    signOutLabel = "退出失败，请重试";
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            className="min-h-9 min-w-9 shrink-0 sm:min-h-7 sm:min-w-0"
            size="sm"
            variant="outline"
          />
        }
      >
        <UserRound aria-hidden="true" className="size-4 sm:hidden" />
        <span className="sr-only sm:not-sr-only sm:max-w-36 sm:truncate">
          {user.name}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-60 max-w-(--available-width)"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="wrap-anywhere">{user.email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {isAdmin ? (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel>写作后台</DropdownMenuLabel>
              <DropdownMenuItem render={<Link href="/settings/admin" />}>
                后台管理
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuGroup>
          <DropdownMenuLabel>账号设置</DropdownMenuLabel>
          <DropdownMenuItem render={<Link href="/settings/password" />}>
            修改密码
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link href="/settings/security" />}>
            安全设置
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link href="/settings/two-factor" />}>
            两步验证
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={signOut.isPending}
          onClick={() => {
            signOut.mutate();
          }}
          variant="destructive"
        >
          {signOutLabel}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export const UserMenuAccount = (props: UserMenuAccountProps) => (
  <QueryProvider devtools={false} toaster={false}>
    <UserMenuAccountContent {...props} />
  </QueryProvider>
);
