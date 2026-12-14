import { notFound } from "next/navigation";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import {
  AdminBackLink,
  SettingsPageHeader,
} from "#src/components/admin-page-shell.tsx";
import { DeviceEditor } from "#src/components/device-editor.tsx";
import type { EditableDevice } from "#src/components/device-editor.tsx";
import {
  isForbidden,
  isMissingPost,
  requireSession,
} from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const PATH = "/settings/admin/devices";

type LoadedDevice = Awaited<ReturnType<typeof serverCall.media.devices.byId>>;

const toEditable = (device: LoadedDevice): EditableDevice => ({
  brand: device.brand,
  category: device.category,
  description: device.description,
  id: device.id,
  imageKey: device.imageKey,
  link: device.link,
  name: device.name,
  published: device.published,
  slug: device.slug,
  sortOrder: device.sortOrder,
  specs: device.specs,
  status: device.status,
  tags: device.tags,
});

/** The device editor. `/new` opens an empty form; every other id loads that row. */
const AdminDeviceEditorPage = async ({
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
          description="填好设备信息，保存后会跳到它的编辑页。"
          title="新建设备"
        />
        <AdminBackLink href={PATH} />
        <DeviceEditor device={null} />
      </div>
    );
  }

  let forbidden = false;
  let device: LoadedDevice | null = null;

  try {
    device = await serverCall.media.devices.byId({ id });
  } catch (error) {
    if (isForbidden(error)) {
      forbidden = true;
    } else if (isMissingPost(error)) {
      notFound();
    } else {
      throw error;
    }
  }

  if (forbidden || device === null) {
    return <AdminForbidden />;
  }

  return (
    <div className="grid gap-6" data-slot="settings-page">
      <SettingsPageHeader
        description="改一台设备的照片、规格、链接与可见性。"
        title="编辑设备"
      />
      <AdminBackLink href={PATH} />
      <DeviceEditor device={toEditable(device)} />
    </div>
  );
};

export default AdminDeviceEditorPage;
