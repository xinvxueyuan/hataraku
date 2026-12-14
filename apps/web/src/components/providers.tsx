"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider, useTheme } from "next-themes";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";

import { Toaster } from "@hataraku/ui/components/sonner";

import { getQueryClient } from "#src/lib/query-client.ts";

const loadReactQueryDevtools = async () => {
  const devtoolsModule = await import("@tanstack/react-query-devtools");

  return devtoolsModule.ReactQueryDevtools;
};

const ReactQueryDevtools = dynamic(loadReactQueryDevtools, { ssr: false });

const ThemedToaster = () => {
  const { theme } = useTheme();
  const toasterTheme = theme === "light" || theme === "dark" ? theme : "system";

  return <Toaster richColors theme={toasterTheme} />;
};

export const Providers = ({
  children,
  nonce,
}: {
  children: ReactNode;
  nonce: string | undefined;
}) => {
  const queryClient = getQueryClient();

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      disableTransitionOnChange
      nonce={nonce}
    >
      <QueryClientProvider client={queryClient}>
        {children}
        {process.env.NODE_ENV === "development" ? (
          <ReactQueryDevtools buttonPosition="bottom-right" />
        ) : null}
      </QueryClientProvider>
      <ThemedToaster />
    </ThemeProvider>
  );
};
