import { MediaImage } from "#src/components/media-image.tsx";

/**
 * An article's cover, when the article actually has one.
 *
 * A missing cover renders nothing and the text takes the full column. A grey frame holding the
 * title's first letter reads as a broken image ("一" and a dash are indistinguishable at that size),
 * and a placeholder only its author understands is worse than no frame at all.
 */
interface PostCoverProps {
  /** Frame size and margins; the aspect ratio stays fixed unless `aspectClassName` overrides it. */
  className?: string;
  aspectClassName?: string;
  coverKey: string | null;
  /** The first cover on a page is usually the LCP image. */
  preload?: boolean;
  /** Rendered width hint for the browser's image selection. */
  sizes: string;
  title: string;
}

export const hasCover = (coverKey: string | null): boolean =>
  coverKey !== null && coverKey.trim() !== "";

export const PostCover = ({
  aspectClassName = "aspect-video",
  className = "",
  coverKey,
  preload = false,
  sizes,
  title,
}: PostCoverProps) => {
  if (!hasCover(coverKey)) {
    return null;
  }

  return (
    <div
      className={`bg-muted border-border relative overflow-hidden rounded-xl border print:hidden ${aspectClassName} ${className}`}
      data-slot="post-cover"
    >
      <MediaImage
        alt={title}
        assetKey={coverKey}
        className="object-cover"
        fill
        preload={preload}
        sizes={sizes}
      />
    </div>
  );
};
