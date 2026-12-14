import { notFound } from "next/navigation";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import {
  AdminBackLink,
  SettingsPageHeader,
} from "#src/components/admin-page-shell.tsx";
import { SkillEditor } from "#src/components/skill-editor.tsx";
import type { EditableSkill } from "#src/components/skill-editor.tsx";
import {
  isForbidden,
  isMissingPost,
  requireSession,
} from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const PATH = "/settings/admin/skills";

type LoadedSkill = Awaited<ReturnType<typeof serverCall.content.skills.byId>>;

const toEditable = (skill: LoadedSkill): EditableSkill => ({
  category: skill.category,
  description: skill.description,
  iconKey: skill.iconKey,
  id: skill.id,
  level: skill.level,
  levelLabel: skill.levelLabel,
  name: skill.name,
  slug: skill.slug,
  sortOrder: skill.sortOrder,
});

/** The skill editor. `/new` opens an empty form; every other id loads that row. */
const AdminSkillEditorPage = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const { id } = await params;

  await requireSession(PATH);

  if (id === "new") {
    return (
      <div className="grid gap-6" data-slot="settings-page">
        <SettingsPageHeader
          description="填好技能信息，保存后会跳到它的编辑页。"
          title="新建技能"
        />
        <AdminBackLink href={PATH} />
        <SkillEditor skill={null} />
      </div>
    );
  }

  let forbidden = false;
  let skill: LoadedSkill | null = null;

  try {
    skill = await serverCall.content.skills.byId({ id });
  } catch (error) {
    if (isForbidden(error)) {
      forbidden = true;
    } else if (isMissingPost(error)) {
      notFound();
    } else {
      throw error;
    }
  }

  if (forbidden || skill === null) {
    return <AdminForbidden />;
  }

  return (
    <div className="grid gap-6" data-slot="settings-page">
      <SettingsPageHeader
        description="改一项技能的分类、熟练度与排序。"
        title="编辑技能"
      />
      <AdminBackLink href={PATH} />
      <SkillEditor skill={toEditable(skill)} />
    </div>
  );
};

export default AdminSkillEditorPage;
