import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import { TaxonomyEditor } from "#src/components/taxonomy-editor.tsx";
import { requireSession } from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const TaxonomyAdmin = async () => {
  await requireSession("/settings/admin/taxonomy");
  const { role } = await serverCall.authors.me();

  if (role !== "editor" && role !== "admin") {
    return <AdminForbidden />;
  }

  const { categories, tags } = await serverCall.taxonomy.overview();

  return (
    <section className="flex flex-col gap-8">
      <h1 className="font-heading text-3xl font-semibold">分类与标签</h1>
      <section>
        <h2 className="font-heading text-xl font-semibold">分类</h2>
        {categories.map((entry) => (
          <TaxonomyEditor entry={entry} key={entry.id} kind="category" />
        ))}
        <details className="mt-4">
          <summary className="cursor-pointer">新建分类</summary>
          <TaxonomyEditor entry={null} kind="category" />
        </details>
      </section>
      <section>
        <h2 className="font-heading text-xl font-semibold">标签</h2>
        {tags.map((entry) => (
          <TaxonomyEditor entry={entry} key={entry.id} kind="tag" />
        ))}
        <details className="mt-4">
          <summary className="cursor-pointer">新建标签</summary>
          <TaxonomyEditor entry={null} kind="tag" />
        </details>
      </section>
    </section>
  );
};

export default TaxonomyAdmin;
