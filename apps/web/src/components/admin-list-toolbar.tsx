import { Pager } from "@hataraku/components/pager";
import { Button } from "@hataraku/ui/components/button";
import { Input } from "@hataraku/ui/components/input";

import { fieldSurface } from "#src/components/admin-styles.ts";
import { baFocusRing } from "#src/components/ba-focus.ts";

export interface AdminListFilterField {
  label: string;
  name: string;
  options: readonly { label: string; value: string }[];
}

/**
 * The search box, the filter selects and the pager, as one plain GET form.
 *
 * A GET form needs no client JavaScript: submitting it produces exactly the query string the page
 * already knows how to read, so the filtered view is a real URL that can be bookmarked and pasted.
 * The pager below keeps that same query string while it changes the page.
 */
export const AdminListToolbar = ({
  actions,
  fields,
  hrefFor,
  label,
  page,
  path,
  query,
  selected,
  total,
  totalPages,
}: {
  actions?: React.ReactNode;
  fields: readonly AdminListFilterField[];
  hrefFor: (page: number) => string;
  label: string;
  page: number;
  path: string;
  query: string | undefined;
  selected: Readonly<Record<string, string | undefined>>;
  total: number;
  totalPages: number;
}) => (
  <div className="grid gap-4">
    <form
      action={path}
      className="flex flex-wrap items-end gap-3"
      data-slot="admin-list-toolbar"
      method="get"
    >
      <div className="grid w-full min-w-0 gap-1 sm:w-56">
        <label className="text-muted-foreground text-xs" htmlFor="admin-search">
          搜索
        </label>
        <Input
          className="h-9"
          defaultValue={query ?? ""}
          id="admin-search"
          name="q"
          placeholder="标题、slug 或正文"
          type="search"
        />
      </div>

      {fields.map((field) => (
        <div className="grid max-w-full min-w-0 gap-1" key={field.name}>
          <label
            className="text-muted-foreground text-xs"
            htmlFor={`admin-${field.name}`}
          >
            {field.label}
          </label>
          <select
            className={`${fieldSurface} h-9 w-full min-w-0 px-2.5 text-base md:text-sm`}
            defaultValue={selected[field.name] ?? ""}
            id={`admin-${field.name}`}
            name={field.name}
          >
            <option value="">全部</option>
            {field.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      ))}

      <Button size="lg" type="submit">
        筛选
      </Button>

      <a
        className={`${baFocusRing} text-muted-foreground hover:text-ring inline-flex h-9 items-center self-center rounded-md text-sm hover:underline`}
        href={path}
      >
        重置
      </a>

      <p className="text-muted-foreground ml-auto self-center text-sm">
        共 {total} 条
      </p>

      {actions === undefined ? null : (
        <div className="self-center">{actions}</div>
      )}
    </form>

    <Pager
      currentPage={page}
      hrefFor={hrefFor}
      label={label}
      totalPages={totalPages}
    />
  </div>
);
