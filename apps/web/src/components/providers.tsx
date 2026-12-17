"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";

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
  </ThemeProvider>
);
