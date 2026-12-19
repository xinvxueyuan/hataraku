"use client";

import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import Link from "next/link";

import { Button } from "@hataraku/ui/components/button";
import { Card } from "@hataraku/ui/components/card";

import {
  ConfirmDeleteButton,
  firstFailure,
  FormFailure,
} from "#src/components/admin-form-parts.tsx";
import { rowLinkClass, statusPillClass } from "#src/components/admin-styles.ts";
import { api } from "#src/lib/api.ts";
import { projectStatusLabel } from "#src/lib/project-labels.ts";

type ProjectsListInput = NonNullable<
  Parameters<typeof api.content.projects.adminList.queryKey>[0]
>["input"];

/**
 * One page of projects, drafts included. The list is the only place that flips "published" without
 * opening the form; everything else lives on the project's own page.
 */
export const ProjectList = ({
  filtered,
  input,
}: {
  filtered: boolean;
  input: ProjectsListInput;
}) => {
  const queryClient = useQueryClient();

  const { data } = useSuspenseQuery(
    api.content.projects.adminList.queryOptions({ input })
  );

  const invalidate = {
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: api.content.key() });
    },
  };

  const update = useMutation(
    api.content.projects.update.mutationOptions(invalidate)
  );

  const remove = useMutation(
    api.content.projects.remove.mutationOptions(invalidate)
  );

  const failure = firstFailure([update.error, remove.error]);
  const busy = update.isPending || remove.isPending;

  if (data.items.length === 0) {
    return (
      <Card>
        <p className="text-muted-foreground px-4 py-8 text-center text-sm">
          {filtered
            ? "没有匹配的项目。换个关键词或清掉筛选再看看。"
            : "还没有项目。先建一个，把状态和封面填上。"}
        </p>
      </Card>
    );
  }

  return (
    <Card>
      <FormFailure className="mx-4" message={failure} />
      <ul className="divide-y" data-slot="admin-project-list">
        {data.items.map((project) => (
          <li
            className="flex flex-wrap items-center gap-3 px-4 py-3"
            key={project.id}
          >
            <div className="grid min-w-0 flex-1 gap-0.5">
              <Link
                className={`${rowLinkClass} truncate`}
                href={`/settings/admin/projects/${project.id}`}
              >
                {project.title}
              </Link>
              <span className="text-muted-foreground truncate text-xs">
                {projectStatusLabel(project.status)} · 排序 {project.sortOrder}{" "}
                · /projects/
                {project.slug}
              </span>
            </div>

            {project.featured ? (
              <span className="bg-accent text-accent-foreground rounded-full px-2 py-0.5 text-xs font-medium">
                精选
              </span>
            ) : null}

            <span className={statusPillClass(project.published)}>
              {project.published ? "已发布" : "草稿"}
            </span>

            <Button
              aria-label={`${project.published ? "撤下" : "发布"}项目：${project.title}`}
              disabled={busy}
              onClick={() => {
                update.mutate({
                  id: project.id,
                  published: !project.published,
                });
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              {project.published ? "撤下" : "发布"}
            </Button>

            <ConfirmDeleteButton
              ariaLabel={`删除项目：${project.title}`}
              disabled={busy}
              onConfirm={() => {
                remove.mutate({ id: project.id });
              }}
              size="sm"
            />
          </li>
        ))}
      </ul>
    </Card>
  );
};
