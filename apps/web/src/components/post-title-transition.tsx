import type { ReactNode } from "react";
import { ViewTransition } from "react";

export const PostTitleTransition = ({
  children,
  postId,
}: {
  children: ReactNode;
  postId: number;
}) => (
  <ViewTransition default="none" name={`post-title-${postId}`} share="morph">
    {children}
  </ViewTransition>
);
