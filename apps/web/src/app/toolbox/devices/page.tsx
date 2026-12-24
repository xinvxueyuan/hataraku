import Link from "next/link";

import { compactLink } from "@hataraku/components/compact-link";
import { focusRing } from "@hataraku/components/focus-ring";
import { Badge } from "@hataraku/ui/components/badge";

import { MediaImage } from "#src/components/media-image.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { ToolboxSection } from "#src/components/toolbox-section.tsx";
import {
  deviceCategoryLabel,
  deviceStatusLabel,
} from "#src/lib/content-labels.ts";
import { withEmptySectionRobots } from "#src/lib/empty-section-metadata.ts";
import { collectionPageSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * The device shelf: the machines the site runs on, with the specs the owner recorded.
 *
 * Devices are short by nature, so the section reads one generous page rather than paginating a list
 * that will never reach a second one.
 */

export const generateMetadata = async () => {
  const metadata = await pageMetadata({
    description: "手边的机器，连同它们的规格。",
    path: "/toolbox/devices",
    title: "设备",
  });

  return await withEmptySectionRobots(metadata, async () => {
    const devices = await serverCall.media.devices.list({
      page: 1,
      pageSize: 1,
    });

    return devices.total;
  });
};

const PAGE_SIZE = 100;

type Device = Awaited<
  ReturnType<typeof serverCall.media.devices.list>
>["items"][number];

const specEntries = (
  specs: Record<string, string> | null
): { label: string; value: string }[] => {
  if (specs === null) {
    return [];
  }

  const entries = Object.entries(specs);

  const [first] = entries;

  if (first !== undefined && entries.length === 1 && first[0] === "raw") {
    return [{ label: "规格", value: first[1] }];
  }

  return entries.map(([label, value]) => ({ label, value }));
};

const DeviceCard = ({
  device,
  preload,
}: {
  device: Device;
  preload: boolean;
}) => {
  const specs = specEntries(device.specs);

  return (
    <article
      className="surface-panel flex h-full scroll-mt-24 flex-col overflow-hidden"
      id={`device-${device.slug}`}
    >
      {device.imageKey === null ? null : (
        <div className="bg-muted border-border relative aspect-video overflow-hidden border-b">
          <MediaImage
            alt={`${device.name} 的照片`}
            assetKey={device.imageKey}
            className="object-cover"
            fill
            preload={preload}
            sizes="(min-width: 1280px) 32rem, (min-width: 640px) 50vw, 100vw"
          />
        </div>
      )}

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="font-heading font-bold tracking-tight">
            {device.name}
          </h2>
          <span className="flex shrink-0 gap-1">
            <Badge variant="outline">
              {deviceCategoryLabel(device.category)}
            </Badge>
            <Badge variant="secondary">
              {deviceStatusLabel(device.status)}
            </Badge>
          </span>
        </div>

        {device.brand === null ? null : (
          <p className="text-muted-foreground text-xs">{device.brand}</p>
        )}
        {device.description === null ? null : (
          <p className="text-muted-foreground text-sm">{device.description}</p>
        )}

        {specs.length === 0 ? null : (
          <dl className="text-muted-foreground grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            {specs.map((spec) => (
              <div className="contents" key={spec.label}>
                <dt>{spec.label}</dt>
                <dd>{spec.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {device.link === null ? null : (
          <a
            className={`${compactLink} mt-auto text-sm underline underline-offset-4`}
            href={device.link}
            rel="noopener noreferrer"
            target="_blank"
          >
            了解更多
          </a>
        )}
      </div>
    </article>
  );
};

const DevicesPage = async () => {
  const [devices, origin] = await Promise.all([
    serverCall.media.devices.list({ page: 1, pageSize: PAGE_SIZE }),
    siteOrigin(),
  ]);

  const url = absoluteUrl(origin, "/toolbox/devices");

  const preloadIndex = devices.items.findIndex(
    (device) => device.imageKey !== null && device.imageKey.trim() !== ""
  );

  const graph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageSchema({
        description: "手边的机器，连同它们的规格。",
        items: devices.items.map((device) => ({
          name: device.name,
          url: `${url}#device-${device.slug}`,
        })),
        locale: SITE_LOCALE,
        origin,
        title: "设备",
        totalItems: devices.total,
        url,
      }),
    ],
  };

  return (
    <>
      <JsonLd data={graph} />
      <ToolboxSection
        count={`共 ${devices.total} 台设备`}
        description="手边的机器，连同它们的规格。"
        empty={
          <p className="text-muted-foreground surface-panel p-6">
            还没有设备记录。整理好手上在用的机器后，会在这里列出它们的规格——先去{" "}
            <Link className={`${focusRing} underline`} href="/about">
              关于
            </Link>{" "}
            了解这个站点。
          </p>
        }
        hasItems={devices.items.length > 0}
        title="设备"
      >
        <ul className="grid gap-4 sm:grid-cols-2" data-slot="device-list">
          {devices.items.map((device, index) => (
            <li key={device.id}>
              <DeviceCard device={device} preload={index === preloadIndex} />
            </li>
          ))}
        </ul>
      </ToolboxSection>
    </>
  );
};

export default DevicesPage;
