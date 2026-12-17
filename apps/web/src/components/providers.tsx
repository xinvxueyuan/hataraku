"use client";

import { ThemeProvider, useTheme } from "next-themes";
import type { ReactNode } from "react";

import { Toaster } from "@hataraku/ui/components/sonner";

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
}) => (
  <ThemeProvider
    attribute="class"
    defaultTheme="system"
    disableTransitionOnChange
    nonce={nonce}
  >
    {children}
    <ThemedToaster />
  </ThemeProvider>
);
