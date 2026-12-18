"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SubmitEvent } from "react";

import { Input } from "@hataraku/ui/components/input";
import { Label } from "@hataraku/ui/components/label";

import {
  FormActions,
  FormFailure,
  firstFailure,
  optionalText,
  splitTags,
  useUnsavedChanges,
} from "#src/components/admin-form-parts.tsx";
import { checkboxClass, fieldSurface } from "#src/components/admin-styles.ts";
import { ImageUploader } from "#src/components/image-uploader.tsx";
import { api } from "#src/lib/api.ts";
import { formatDeviceSpecs, parseDeviceSpecs } from "#src/lib/device-specs.ts";

const STATUSES = [
  { label: "在用", value: "active" },
  { label: "退役", value: "archived" },
] as const;

const CATEGORY_SUGGESTIONS = ["gear", "network", "phone"];

export interface EditableDevice {
  brand: string | null;
  category: string;
  description: string | null;
  id: string;
  imageKey: string | null;
  link: string | null;
  name: string;
  published: boolean;
  slug: string;
  sortOrder: number;
  specs: Record<string, string> | null;
  status: string;
  tags: string[];
}

interface DeviceForm {
  brand: string;
  category: string;
  description: string;
  imageKey: string;
  link: string;
  name: string;
  published: boolean;
  slug: string;
  sortOrder: string;
  specs: string;
  status: string;
  tags: string;
}

const EMPTY_FORM: DeviceForm = {
  brand: "",
  category: "gear",
  description: "",
  imageKey: "",
  link: "",
  name: "",
  published: true,
  slug: "",
  sortOrder: "0",
  specs: "",
  status: "active",
  tags: "",
};

const initialForm = (device: EditableDevice | null): DeviceForm => {
  if (device === null) {
    return EMPTY_FORM;
  }

  return {
    brand: device.brand ?? "",
    category: device.category,
    description: device.description ?? "",
    imageKey: device.imageKey ?? "",
    link: device.link ?? "",
    name: device.name,
    published: device.published,
    slug: device.slug,
    sortOrder: String(device.sortOrder),
    specs: formatDeviceSpecs(device.specs),
    status: device.status,
    tags: device.tags.join(", "),
  };
};

const toPayload = (form: DeviceForm) => ({
  brand: optionalText(form.brand),
  category: form.category,
  description: optionalText(form.description),
  imageKey: optionalText(form.imageKey),
  link: optionalText(form.link),
  name: form.name,
  published: form.published,
  slug: form.slug,
  sortOrder: Number(form.sortOrder),
  specs: parseDeviceSpecs(form.specs),
  status: form.status,
  tags: splitTags(form.tags),
});

/** The device form: one machine on the shelf, with the specs the card prints. */
export const DeviceEditor = ({ device }: { device: EditableDevice | null }) => {
  const router = useRouter();
  const [form, setForm] = useState<DeviceForm>(() => initialForm(device));

  const patch = (changes: Partial<DeviceForm>) => {
    setForm((previous) => ({ ...previous, ...changes }));
  };

  const create = useMutation(
    api.media.devices.create.mutationOptions({
      onSuccess: (created) => {
        router.replace(`/settings/admin/devices/${created.id}`);
      },
    })
  );

  const update = useMutation(
    api.media.devices.update.mutationOptions({
      onSuccess: () => {
        router.refresh();
      },
    })
  );

  const remove = useMutation(
    api.media.devices.remove.mutationOptions({
      onSuccess: () => {
        router.push("/settings/admin/devices");
      },
    })
  );

  const unsaved = useUnsavedChanges(
    JSON.stringify(form),
    create.isPending || update.isPending,
    update.isSuccess || create.isSuccess
  );

  const save = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (device === null) {
      create.mutate(toPayload(form));

      return;
    }

    update.mutate({ ...toPayload(form), id: device.id });
  };

  return (
    <form className="grid gap-5" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="device-name">名称</Label>
          <Input
            id="device-name"
            onChange={(event) => {
              patch({ name: event.target.value });
            }}
            required
            value={form.name}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="device-slug">Slug</Label>
          <Input
            id="device-slug"
            onChange={(event) => {
              patch({ slug: event.target.value });
            }}
            placeholder="留空按名称生成"
            value={form.slug}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="device-brand">品牌</Label>
          <Input
            id="device-brand"
            onChange={(event) => {
              patch({ brand: event.target.value });
            }}
            value={form.brand}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="device-category">分类</Label>
          <Input
            id="device-category"
            list="device-category-suggestions"
            onChange={(event) => {
              patch({ category: event.target.value });
            }}
            required
            value={form.category}
          />
          <datalist id="device-category-suggestions">
            {CATEGORY_SUGGESTIONS.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </datalist>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="device-status">状态</Label>
          <Input
            id="device-status"
            list="device-status-suggestions"
            onChange={(event) => {
              patch({ status: event.target.value });
            }}
            required
            value={form.status}
          />
          <datalist id="device-status-suggestions">
            {STATUSES.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </datalist>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="device-sort-order">排序权重</Label>
          <Input
            id="device-sort-order"
            min={0}
            onChange={(event) => {
              patch({ sortOrder: event.target.value });
            }}
            type="number"
            value={form.sortOrder}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="device-link">链接</Label>
          <Input
            id="device-link"
            onChange={(event) => {
              patch({ link: event.target.value });
            }}
            placeholder="https://…"
            type="url"
            value={form.link}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="device-tags">标签</Label>
          <Input
            id="device-tags"
            onChange={(event) => {
              patch({ tags: event.target.value });
            }}
            placeholder="apple, laptop"
            value={form.tags}
          />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="device-description">简介</Label>
        <textarea
          className={`${fieldSurface} min-h-20 px-3 py-2 text-sm`}
          id="device-description"
          onChange={(event) => {
            patch({ description: event.target.value });
          }}
          value={form.description}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="device-specs">规格</Label>
        <textarea
          className={`${fieldSurface} min-h-24 px-3 py-2 font-mono text-sm`}
          id="device-specs"
          onChange={(event) => {
            patch({ specs: event.target.value });
          }}
          placeholder={"CPU: M4 Pro\n内存: 36 GB"}
          value={form.specs}
        />
        <p className="text-muted-foreground text-xs">
          每行一条 `名称: 值`；没有冒号时整段作为自由规格。
        </p>
      </div>

      <ImageUploader
        label="设备照片"
        onChange={(key) => {
          patch({ imageKey: key });
        }}
        prefix="devices"
        scope={form.slug}
        value={form.imageKey}
      />

      <label
        className="flex items-center gap-2 text-sm"
        htmlFor="device-published"
      >
        <input
          checked={form.published}
          className={checkboxClass}
          id="device-published"
          onChange={(event) => {
            patch({ published: event.target.checked });
          }}
          type="checkbox"
        />
        前台可见
      </label>

      <FormFailure
        message={firstFailure([create.error, update.error, remove.error])}
      />

      <FormActions
        dirty={unsaved}
        deleteLabel={device === null ? undefined : "删除"}
        isCreating={create.isPending}
        isDeleting={remove.isPending}
        isSaving={update.isPending}
        onDelete={
          device === null
            ? undefined
            : () => {
                remove.mutate({ id: device.id });
              }
        }
        submitLabel={device === null ? "创建" : "保存"}
      />
    </form>
  );
};
