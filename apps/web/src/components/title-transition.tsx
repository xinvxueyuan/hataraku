import type { ReactNode } from "react";
import { ViewTransition } from "react";

/**
 * A shared title between a list row and the detail heading. The two pages give the title the same
 * name, so the browser morphs one into the other during a client navigation; browsers without
 * View Transitions swap pages immediately.
 */
export const TitleTransition = ({
  children,
  name,
}: {
  children: ReactNode;
  name: string;
}) => (
  <ViewTransition default="none" name={name} share="morph">
    {children}
  </ViewTransition>
);
