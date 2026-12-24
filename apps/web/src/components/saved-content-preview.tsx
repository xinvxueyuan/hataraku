import type { ReactNode } from "react";

import { Badge } from "@hataraku/ui/components/badge";

import { SettingsPageHeader } from "#src/components/admin-page-shell.tsx";
import { focusRing } from "#src/components/focus-ring.ts";
import { PostCover } from "#src/components/post-cover.tsx";

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Shanghai",
});

/**
 * The saved version of a long-form record, rendered with the public article pipeline.
 *
 * The body arrives already rendered by `renderMdxWithToc`; this shell only supplies the admin
 * frame, status, cover and the note that unsaved editor state is not included.
 */
export const SavedContentPreview = ({
  backHref,
  body,
  coverKey,
  description,
  published,
  title,
  updatedAt,
}: {
  backHref: string;
  body: ReactNode | null;
  coverKey: string | null;
  description: string | null;
  published: boolean;
  title: string;
  updatedAt: Date | null;
}) => (
  <div className="grid gap-6" data-slot="settings-page">
    <SettingsPageHeader
      action={
        <a
          className={`${focusRing} hover:text-ring rounded-sm text-sm underline underline-offset-4`}
          href={backHref}
        >
          返回编辑
        </a>
      }
      description={`这是已保存的版本；${published ? "已经发布" : "尚未发布"}${
        updatedAt === null ? "" : `，更新于 ${dateFormatter.format(updatedAt)}`
      }。编辑器中未保存的改动不会出现在这里。`}
      title="预览"
    />

    <article className="border-border bg-card text-card-foreground shadow-surface rounded-card flex max-w-3xl min-w-0 flex-col gap-6 p-5 wrap-anywhere sm:p-8">
      {coverKey === null ? null : (
        <PostCover
          aspectClassName="aspect-[2/1]"
          coverKey={coverKey}
          preload
          sizes="(min-width: 768px) 768px, 100vw"
          title={title}
        />
      )}
      <header className="flex flex-col gap-3">
        <Badge variant={published ? "default" : "secondary"}>
          {published ? "已发布" : "草稿"}
        </Badge>
        <h2 className="section-title font-heading text-foreground text-4xl leading-tight font-bold tracking-tight">
          {title}
        </h2>
        {description === null ? null : (
          <p className="text-muted-foreground">{description}</p>
        )}
      </header>

      {body === null ? (
        <p className="text-muted-foreground">这里还没有正文。</p>
      ) : (
        <div className="prose prose-neutral dark:prose-invert max-w-measure">
          {body}
        </div>
      )}
    </article>
  </div>
);
