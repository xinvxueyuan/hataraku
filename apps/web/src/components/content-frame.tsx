import type { ReactNode } from "react";

const widths = {
  catalog: "max-w-5xl",
  reading: "max-w-3xl",
  workspace: "max-w-6xl",
} as const;

export const ContentFrame = ({
  children,
  width = "catalog",
}: {
  children: ReactNode;
  width?: keyof typeof widths;
}) => (
  <div className={`mx-auto flex w-full flex-col gap-10 ${widths[width]}`}>
    {children}
  </div>
);
