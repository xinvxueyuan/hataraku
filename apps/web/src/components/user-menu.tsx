"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Button } from "@hataraku/ui/components/button";

const UserMenuAccount = dynamic(async () => {
  const accountModule = await import("#src/components/user-menu-account.tsx");

  return accountModule.UserMenuAccount;
});

interface UserMenuProps {
  /** Computed on the server from the write allowlist; the browser never sees the list itself. */
  isAdmin: boolean;
  user: { name: string; email: string } | null;
}

export const UserMenu = ({ isAdmin, user }: UserMenuProps) => {
  const pathname = usePathname();

  if (!user) {
    return pathname === "/login" ? null : (
      <Button
        className="min-h-9 sm:min-h-7"
        nativeButton={false}
        render={<Link href="/login" />}
        size="sm"
        variant="outline"
      >
        登录
      </Button>
    );
  }

  return <UserMenuAccount isAdmin={isAdmin} user={user} />;
};
