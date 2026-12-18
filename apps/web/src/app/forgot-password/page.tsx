import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";

import { baFocusRing } from "#src/components/ba-focus.ts";
import { ForgotPasswordForm } from "#src/components/forgot-password-form.tsx";
import { QueryProvider } from "#src/components/query-provider.tsx";

export const metadata: Metadata = {
  description: "通过邮箱重置登录密码。",
  robots: { follow: false, index: false },
  title: "忘记密码",
};

const ForgotPasswordPage = async () => {
  const requestHeaders = await headers();
  const nonce = requestHeaders.get("x-nonce") ?? undefined;

  return (
    <div className="grid gap-4">
      <QueryProvider>
        <ForgotPasswordForm nonce={nonce} />
      </QueryProvider>
      <p className="text-muted-foreground text-center text-sm">
        <Link
          className={`${baFocusRing} hover:text-ring rounded-sm underline underline-offset-4`}
          href="/login"
        >
          返回登录
        </Link>
      </p>
    </div>
  );
};

export default ForgotPasswordPage;
