import Link from "next/link";

import { Card } from "@hataraku/ui/components/card";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import { SettingsPageHeader } from "#src/components/admin-page-shell.tsx";
import { rowLinkClass } from "#src/components/admin-styles.ts";
import { skillCategoryLabel } from "#src/lib/content-labels.ts";
import { isForbidden, requireSession } from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const PATH = "/settings/admin/skills";

/** The skills shelf index. Skills are always visible, so there is no draft badge. */
const AdminSkillsPage = async () => {
  await requireSession(PATH);

  let forbidden = false;

  let skills: Awaited<
    ReturnType<typeof serverCall.content.skills.adminList>
  > | null = null;

  try {
    skills = await serverCall.content.skills.adminList();
  } catch (error) {
    if (isForbidden(error)) {
      forbidden = true;
    } else {
      throw error;
    }
  }

  if (forbidden || skills === null) {
    return <AdminForbidden />;
  }

  return (
    <div className="grid gap-6" data-slot="settings-page">
      <SettingsPageHeader
        action={
          <Link
            className="ba-action inline-flex h-9 items-center rounded-lg px-4 text-sm font-medium"
            href={`${PATH}/new`}
          >
            新建
          </Link>
        }
        description="按分类整理的技术栈与熟练度。"
        title="技能"
      />

      <Card>
        {skills.length === 0 ? (
          <p className="text-muted-foreground px-4 py-8 text-center text-sm">
            还没有技能记录。先添加一项。
          </p>
        ) : (
          <ul className="divide-y" data-slot="admin-skill-list">
            {skills.map((skill) => (
              <li
                className="flex flex-wrap items-center gap-3 px-4 py-3"
                key={skill.id}
              >
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <Link
                    className={`${rowLinkClass} truncate`}
                    href={`${PATH}/${skill.id}`}
                  >
                    {skill.name}
                  </Link>
                  <span className="text-muted-foreground truncate text-xs">
                    {skillCategoryLabel(skill.category)} · /toolbox/skills
                  </span>
                </div>

                <span className="text-muted-foreground text-xs">
                  {skill.levelLabel ?? `熟练度 ${skill.level}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

export default AdminSkillsPage;
