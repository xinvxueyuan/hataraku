"use client";

import { useEffect, useState } from "react";

import { Button } from "@hataraku/ui/components/button";
import { Check, Copy, Share2 } from "@hataraku/ui/icons";

type ShareStatus = "copied" | "error" | null;

const STATUS_LABELS = {
  copied: "链接已复制",
  error: "复制失败，请从地址栏复制",
} as const;

/**
 * The two ways a reader shares a page: copy its canonical URL, or hand it to the system share
 * sheet when the browser has one. A browser without a share sheet gets the copy action instead,
 * so the control never disappears between the server-rendered and hydrated trees.
 */
export const ShareActions = ({
  label = "分享本页",
  title,
  url,
}: {
  label?: string;
  title: string;
  url: string;
}) => {
  const [status, setStatus] = useState<ShareStatus>(null);

  useEffect(() => {
    const timer =
      status === null
        ? undefined
        : window.setTimeout(() => {
            setStatus(null);
          }, 2400);

    return () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
    };
  }, [status]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
  };

  const share = async () => {
    if (navigator.share === undefined) {
      await copy();

      return;
    }

    try {
      await navigator.share({ title, url });
    } catch {
      // A cancelled share sheet is not an error; the reader simply changed their mind.
    }
  };

  return (
    <div
      className="flex flex-wrap items-center gap-2 print:hidden"
      data-slot="share-actions"
    >
      <span className="text-muted-foreground text-xs">{label}</span>
      <Button
        data-action="copy-link"
        onClick={() => {
          void copy();
        }}
        size="sm"
        type="button"
        variant="outline"
      >
        {status === "copied" ? (
          <Check aria-hidden="true" className="size-3.5" />
        ) : (
          <Copy aria-hidden="true" className="size-3.5" />
        )}
        复制链接
      </Button>
      <Button
        onClick={() => {
          void share();
        }}
        size="sm"
        type="button"
        variant="outline"
      >
        <Share2 aria-hidden="true" className="size-3.5" />
        分享
      </Button>
      <output aria-live="polite" className="text-muted-foreground text-xs">
        {status === null ? "" : STATUS_LABELS[status]}
      </output>
    </div>
  );
};
