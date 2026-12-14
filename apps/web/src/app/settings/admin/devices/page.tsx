import Link from "next/link";

import { Badge } from "@hataraku/ui/components/badge";
import { Card } from "@hataraku/ui/components/card";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import { SettingsPageHeader } from "#src/components/admin-page-shell.tsx";
import {
  deviceCategoryLabel,
  deviceStatusLabel,
} from "#src/lib/content-labels.ts";
import { isForbidden, requireSession } from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const PATH = "/settings/admin/devices";

/** The device shelf index, drafts included. */
const AdminDevicesPage = async () => {
  await requireSession(PATH);

  let forbidden = false;

  let devices: Awaited<
    ReturnType<typeof serverCall.media.devices.adminList>
  > | null = null;

  try {
    devices = await serverCall.media.devices.adminList();
  } catch (error) {
    if (isForbidden(error)) {
      forbidden = true;
    } else {
      throw error;
    }
  }

  if (forbidden || devices === null) {
    return <AdminForbidden />;
  }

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
        description="手边的机器，连同它们的规格。"
        title="设备"
      />

      <Card>
        {devices.length === 0 ? (
          <p className="text-muted-foreground px-4 py-8 text-center text-sm">
            还没有设备记录。先添加一台。
          </p>
        ) : (
          <ul className="divide-y" data-slot="admin-device-list">
            {devices.map((device) => (
              <li
                className="flex flex-wrap items-center gap-3 px-4 py-3"
                key={device.id}
              >
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <Link
                    className="truncate font-medium hover:underline"
                    href={`${PATH}/${device.id}`}
                  >
                    {device.name}
                  </Link>
                  <span className="text-muted-foreground truncate text-xs">
                    {deviceCategoryLabel(device.category)} ·{" "}
                    {deviceStatusLabel(device.status)} · /toolbox/devices
                  </span>
                </div>

                <Badge variant="outline">{device.brand ?? "未填品牌"}</Badge>
                <span
                  className={
                    device.published
                      ? "bg-success/15 text-success rounded-full px-2 py-0.5 text-xs font-medium"
                      : "bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium"
                  }
                >
                  {device.published ? "已发布" : "草稿"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

export default AdminDevicesPage;
