import Image from "next/image";

import { assetUrl, isMediaUrl } from "#src/components/asset-url.ts";

/**
 * A media thumbnail, resolved from a stored key or an absolute URL.
 *
 * The configured media host is listed under `images.remotePatterns`, so its objects go through
 * Next's optimizer. Any other absolute URL (a remote avatar, a hand-entered link) stays
 * unoptimized because the app cannot pre-authorize an arbitrary host. `fill` keeps the frame from
 * collapsing while the image loads; when a row carries dimensions the image keeps its own aspect
 * ratio instead of being cropped to the frame.
 */
interface MediaImageProps {
  alt: string;
  /** Stored object key, used when `src` is absent. */
  assetKey?: string | null;
  className?: string;
  /** Stretch to a `relative` parent's box. */
  fill?: boolean;
  height?: number | null;
  /** Responsive width hint; pass the real rendered width from the caller. */
  sizes?: string;
  /** The image is likely the largest thing above the fold; let the document preload it. */
  preload?: boolean;
  src?: string | null;
  width?: number | null;
}

export const MediaImage = ({
  alt,
  assetKey,
  className,
  fill = false,
  height,
  preload = false,
  sizes = "(min-width: 1024px) 50vw, 100vw",
  src,
  width,
}: MediaImageProps) => {
  const url = assetUrl(src) ?? assetUrl(assetKey);

  if (url === null) {
    return null;
  }

  const optimized = isMediaUrl(url);

  if (
    !fill &&
    width !== null &&
    width !== undefined &&
    width > 0 &&
    height !== null &&
    height !== undefined &&
    height > 0
  ) {
    return (
      <Image
        alt={alt}
        className={className}
        fetchPriority={preload ? "high" : undefined}
        height={height}
        preload={preload}
        sizes={sizes}
        src={url}
        unoptimized={!optimized}
        width={width}
      />
    );
  }

  return (
    <Image
      alt={alt}
      className={className}
      fetchPriority={preload ? "high" : undefined}
      fill
      preload={preload}
      sizes={sizes}
      src={url}
      unoptimized={!optimized}
    />
  );
};
