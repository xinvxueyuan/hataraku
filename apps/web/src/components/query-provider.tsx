"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";

import { getQueryClient } from "#src/lib/query-client.ts";

const loadReactQueryDevtools = async () => {
  const devtoolsModule = await import("@tanstack/react-query-devtools");

  return devtoolsModule.ReactQueryDevtools;
};

const ReactQueryDevtools = dynamic(loadReactQueryDevtools, { ssr: false });

/**
 * Client cache for interactive surfaces.
 *
 * Public reading pages do not use React Query, so the provider lives around the auth, todo, account
 * menu, and settings trees rather than the document root.
 */
export const QueryProvider = ({
  children,
  devtools = true,
}: {
  children: ReactNode;
  devtools?: boolean;
}) => (
  <QueryClientProvider client={getQueryClient()}>
    {children}
    {process.env.NODE_ENV === "development" && devtools ? (
      <ReactQueryDevtools buttonPosition="bottom-right" />
    ) : null}
  </QueryClientProvider>
);
