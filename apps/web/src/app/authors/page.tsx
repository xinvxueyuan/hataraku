import type { Metadata } from "next";
import Link from "next/link";

import { AuthorAvatar } from "#src/components/author-byline.tsx";
import { serverCall } from "#src/server/query.ts";

export const metadata: Metadata = {
  description: "认识玖弦小站的作者。",
  title: "作者",
};

const AuthorsPage = async () => {
  const authors = await serverCall.authors.list();

  return (
    <section className="flex flex-col gap-10">
      <header className="flex flex-col gap-3">
        <p className="text-muted-foreground font-mono text-xs tracking-widest">
          PEOPLE / 玖弦小站
        </p>
        <h1 className="font-heading text-5xl font-semibold">作者</h1>
        <p className="text-muted-foreground font-serif text-lg">
          认识这里的写作者。
        </p>
      </header>
      {authors.length === 0 ? (
        <p className="text-muted-foreground">目前还没有公开作者。</p>
      ) : (
        <ul className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {authors.map((author) => (
            <li key={author.slug}>
              <Link
                className="group flex h-full flex-col items-center gap-3 text-center"
                href={`/authors/${author.slug}`}
              >
                <AuthorAvatar author={author} size="lg" />
                <span className="font-heading group-hover:text-ring text-lg font-semibold">
                  {author.displayName}
                </span>
                <span className="text-muted-foreground text-sm">
                  {author.bio ?? "暂无简介"}
                </span>
                <span className="text-muted-foreground font-mono text-xs">
                  {author.workCount} 件作品
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default AuthorsPage;
