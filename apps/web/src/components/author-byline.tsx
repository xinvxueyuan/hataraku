import Image from "next/image";
import Link from "next/link";

export interface AuthorIdentity {
  avatar: string | null;
  displayName: string;
  slug: string;
}

export const AuthorAvatar = ({ author }: { author: AuthorIdentity }) => (
  <span className="bg-muted text-foreground border-border inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border text-sm font-semibold">
    {author.avatar !== null &&
    (author.avatar.startsWith("https://") || author.avatar.startsWith("/")) ? (
      <Image
        alt=""
        className="size-full object-cover"
        height={40}
        src={author.avatar}
        unoptimized
        width={40}
      />
    ) : (
      <span aria-hidden="true">{author.displayName.slice(0, 1)}</span>
    )}
  </span>
);

export const AuthorByline = ({
  authors,
}: {
  authors: readonly AuthorIdentity[];
}) =>
  authors.length === 0 ? null : (
    <div
      className="flex flex-wrap items-center gap-x-4 gap-y-2"
      aria-label="作者"
    >
      {authors.map((author) => (
        <Link
          className="hover:text-ring inline-flex min-h-11 items-center gap-2 text-sm"
          href={`/authors/${author.slug}`}
          key={author.slug}
        >
          <AuthorAvatar author={author} />
          <span>{author.displayName}</span>
        </Link>
      ))}
    </div>
  );
