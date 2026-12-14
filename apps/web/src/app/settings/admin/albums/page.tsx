import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import Link from "next/link";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import {
  adminListHref,
  readAdminBoolean,
  readAdminChoice,
  readAdminPage,
  readAdminQuery,
} from "#src/components/admin-list-query.ts";
import { AdminListToolbar } from "#src/components/admin-list-toolbar.tsx";
import { SettingsPageHeader } from "#src/components/admin-page-shell.tsx";
import { AlbumList } from "#src/components/album-list.tsx";
import { isForbidden, requireSession } from "#src/server/admin.ts";
import { getQueryClient, serverApi, serverCall } from "#src/server/query.ts";

const PATH = "/settings/admin/albums";
const PAGE_SIZE = 10;
const SORTS = ["date", "created"] as const;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** The albums index: search, filter by visibility, sort, one page at a time. */
const AdminAlbumsPage = async ({ searchParams }: PageProps) => {
  await requireSession(PATH);

  const params = await searchParams;
  const published = readAdminBoolean(params.published);
  const sort = readAdminChoice(params.sort, SORTS, "date");

  const input = {
    page: readAdminPage(params.page),
    pageSize: PAGE_SIZE,
    published,
    query: readAdminQuery(params.q),
    sort,
  };

  let forbidden = false;

  let list: Awaited<
    ReturnType<typeof serverCall.media.albums.adminList>
  > | null = null;

  try {
    list = await serverCall.media.albums.adminList(input);
  } catch (error) {
    if (isForbidden(error)) {
      forbidden = true;
    } else {
      throw error;
    }
  }

  if (forbidden || list === null) {
    return <AdminForbidden />;
  }

  const queryClient = getQueryClient();

  queryClient.setQueryData(
    serverApi.media.albums.adminList.queryKey({ input }),
    list
  );

  return (
    <div className="grid gap-6" data-slot="settings-page">
      <SettingsPageHeader
        action={
          <Link
            className="bg-primary text-primary-foreground inline-flex h-9 items-center rounded-md px-4 text-sm font-medium"
            href={`${PATH}/new`}
          >
            新建
          </Link>
        }
        description="影像集与照片，含拍摄日期、封面与展示顺序。"
        title="相册"
      />
      <AdminListToolbar
        fields={[
          {
            label: "可见性",
            name: "published",
            options: [
              { label: "已发布", value: "true" },
              { label: "草稿", value: "false" },
            ],
          },
          {
            label: "排序",
            name: "sort",
            options: [
              { label: "拍摄日期", value: "date" },
              { label: "创建时间", value: "created" },
            ],
          },
        ]}
        hrefFor={(page) =>
          adminListHref(PATH, {
            page,
            published: input.published,
            q: input.query,
            sort: input.sort,
          })
        }
        label="相册分页"
        page={list.page}
        path={PATH}
        query={input.query}
        selected={{
          published:
            input.published === undefined ? undefined : String(input.published),
          sort: input.sort,
        }}
        total={list.total}
        totalPages={list.totalPages}
      />

      <HydrationBoundary state={dehydrate(queryClient)}>
        <AlbumList
          filtered={input.query !== undefined || published !== undefined}
          input={input}
        />
      </HydrationBoundary>
    </div>
  );
};

export default AdminAlbumsPage;
