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

/**
 * The saved version of a post, rendered by the same MDX pipeline as the public article.
 *
 * The editor keeps unsaved changes in the browser, so this page deliberately reads the stored row:
 * it answers "what will publish?", not "what am I typing?". Opening it in a new tab leaves the
 * editor state untouched.
 */

const PATH = "/settings/admin/posts";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "预览",
};

interface PageProps {
  params: Promise<{ id: string }>;
}

const PostPreviewPage = async ({ params }: PageProps) => {
  const { id: rawId } = await params;
  const id = Number(rawId);

  if (!Number.isInteger(id) || id <= 0) {
    notFound();
  }

  await requireSession(PATH);

  let post: Awaited<ReturnType<typeof serverCall.posts.byId>>;

  try {
    post = await serverCall.posts.byId({ id });
  } catch (error) {
    if (isForbidden(error)) {
      return <AdminForbidden />;
    }

    if (isMissingPost(error)) {
      notFound();
    }

    throw error;
  }

  const prepared =
    post.bodyMd === null ? null : prepareBody(post.bodyMd, post.title);

  const rendered = prepared === null ? null : await renderMdxWithToc(prepared);

  return (
    <SavedContentPreview
      backHref={`${PATH}/${post.id}`}
      body={rendered?.content ?? null}
      coverKey={post.coverKey}
      description={post.description}
      published={post.status === "published"}
      title={post.title}
      updatedAt={post.updatedAt}
    />
  );
};

export default PostPreviewPage;
