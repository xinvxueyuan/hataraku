"use client";

import { useTheme } from "next-themes";

import { Toaster } from "@hataraku/ui/components/sonner";

export const ThemedToaster = () => {
  const { theme } = useTheme();
  const toasterTheme = theme === "light" || theme === "dark" ? theme : "system";

  return <Toaster richColors theme={toasterTheme} />;
};
