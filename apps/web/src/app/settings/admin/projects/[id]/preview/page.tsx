import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import { SavedContentPreview } from "#src/components/saved-content-preview.tsx";
import { prepareBody } from "#src/lib/prepare-body.ts";
import {
  isForbidden,
  isMissingPost,
  requireSession,
} from "#src/server/admin.ts";
import { renderMdxWithToc } from "#src/server/mdx.ts";
import { serverCall } from "#src/server/query.ts";

/** The saved version of a project body, same pipeline and caveat as the post preview. */

const PATH = "/settings/admin/projects";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "预览",
};

interface PageProps {
  params: Promise<{ id: string }>;
}

const ProjectPreviewPage = async ({ params }: PageProps) => {
  const { id } = await params;

  await requireSession(PATH);

  let project: Awaited<ReturnType<typeof serverCall.content.projects.byId>>;

  try {
    project = await serverCall.content.projects.byId({ id });
  } catch (error) {
    if (isForbidden(error)) {
      return <AdminForbidden />;
    }

    if (isMissingPost(error)) {
      notFound();
    }

    throw error;
  }

  const body = project.bodyMd?.trim() ?? "";

  const rendered =
    body === ""
      ? null
      : await renderMdxWithToc(prepareBody(body, project.title));

  return (
    <SavedContentPreview
      backHref={`${PATH}/${project.id}`}
      body={rendered?.content ?? null}
      coverKey={project.coverKey}
      description={project.description}
      published={project.published}
      title={project.title}
      updatedAt={project.updatedAt}
    />
  );
};

export default ProjectPreviewPage;
