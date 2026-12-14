import { MediaImage } from "#src/components/media-image.tsx";

interface DiaryImageSource {
  key: string | null;
  src: string | null;
}

/** The two image columns a diary row can carry, in the order the editor shows them. */
export const diaryImageSources = ({
  imageKeys,
  images,
}: {
  imageKeys: readonly string[];
  images: readonly string[];
}): DiaryImageSource[] => [
  ...imageKeys.map((key) => ({ key, src: null })),
  ...images.flatMap((src) => (src.trim() === "" ? [] : [{ key: null, src }])),
];

/**
 * The square photo strip shared by the diary archive and one entry's page.
 *
 * The date page's first photo is the LCP candidate, so only that caller asks for a preload.
 */
export const DiaryImages = ({
  images,
  preloadFirst = false,
  title,
}: {
  images: readonly DiaryImageSource[];
  preloadFirst?: boolean;
  title: string;
}) => {
  if (images.length === 0) {
    return null;
  }

  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {images.map((image, index) => (
        <li
          className="bg-muted relative aspect-square overflow-hidden rounded-lg border"
          key={image.key ?? image.src ?? String(index)}
        >
          <MediaImage
            alt={`${title} 的照片`}
            assetKey={image.key}
            className="object-cover"
            fill
            preload={preloadFirst && index === 0}
            sizes="(min-width: 640px) 33vw, 50vw"
            src={image.src}
          />
        </li>
      ))}
    </ul>
  );
};
