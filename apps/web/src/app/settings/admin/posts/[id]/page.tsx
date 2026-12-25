import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import { focusRing } from "#src/components/focus-ring.ts";
import { PostEditor } from "#src/components/post-editor.tsx";
import {
  isForbidden,
  isMissingPost,
  requireSession,
} from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

type LoadedPost = Awaited<ReturnType<typeof serverCall.posts.byId>>;

const shell = (children: ReactNode) => (
  <section className="grid gap-6">
    <nav className="text-sm">
      <Link
        className={`${focusRing} text-muted-foreground hover:text-ring rounded-sm hover:underline`}
        href="/settings/admin/posts"
      >
        ← 返回写作后台
      </Link>
    </nav>
    {children}
  </section>
);

/**
 * The editor page.
 *
 * `/settings/admin/posts/new` opens an empty form; every other id loads that post, drafts included.
 * A post that does not exist is a 404, and an account outside the allowlist gets the API's FORBIDDEN
 * rendered as a 403 page. The category list is public taxonomy, so the form can offer it before it
 * knows whether the caller may write.
 */
const AdminPostPage = async ({
  params,
}: PageProps<"/settings/admin/posts/[id]">) => {
  const { id } = await params;

  const session = await requireSession("/settings/admin/posts");

  const { role } = await serverCall.authors.me();

  if (role === "reader") {
    return <AdminForbidden />;
  }

  const authors =
    role === "editor" || role === "admin"
      ? await serverCall.authors.editorList()
      : await serverCall.authors.list();

  const editorProps = {
    authorOptions: authors,
    canAssignAuthors: role === "editor" || role === "admin",
    userId: session.user.id,
  };

  const categories = await serverCall.taxonomy.categories();

  if (id === "new") {
    return shell(
      <>
        <h1 className="section-title font-heading text-foreground text-4xl font-bold tracking-tight">
          新建文章
        </h1>
        <PostEditor {...editorProps} categories={categories} post={null} />
      </>
    );
  }

  const postId = Number(id);

  if (!Number.isSafeInteger(postId) || postId <= 0) {
    notFound();
  }

  let forbidden = false;
  let post: LoadedPost | null = null;

  try {
    post = await serverCall.posts.byId({ id: postId });
  } catch (error) {
    if (isForbidden(error)) {
      forbidden = true;
    } else if (isMissingPost(error)) {
      notFound();
    } else {
      throw error;
    }
  }

  if (forbidden) {
    return <AdminForbidden />;
  }

  return shell(
    <>
      <h1 className="section-title font-heading text-foreground text-4xl font-bold tracking-tight">
        编辑文章
      </h1>
      <PostEditor {...editorProps} categories={categories} post={post} />
    </>
  );
};

export default AdminPostPage;
