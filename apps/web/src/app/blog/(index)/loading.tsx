import { PageHeadingSkeleton } from "#src/components/page-heading.tsx";

const ROWS = [0, 1, 2, 3, 4] as const;

/**
 * Article list skeleton.
 *
 * The rows keep the date rail, the lead-story cover on every viewport, and the one/two-line title
 * split the real list renders, so resolving the stream does not move the content below it.
 *
 * The `(index)` group scopes this boundary to the list: a `loading.tsx` above the detail routes
 * would commit a 200 response before `notFound()` can answer 404.
 */
const Loading = () => (
  <div
    aria-busy="true"
    className="mx-auto flex w-full max-w-5xl flex-col gap-10"
    data-slot="blog-loading"
  >
    <span className="sr-only">正在加载文章列表</span>

    <PageHeadingSkeleton />

    <ul>
      {ROWS.map((row) => {
        const isLead = row === 0;

        return (
          <li className="border-t" key={row}>
            <div
              className={`grid gap-4 py-7 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-6 ${
                isLead ? "sm:py-9" : ""
              }`}
            >
              <div className="flex gap-2 sm:flex-col">
                <div className="bg-muted h-3 w-24 rounded-md motion-safe:animate-pulse" />
                <div className="bg-muted/60 h-3 w-14 rounded-md motion-safe:animate-pulse" />
                <div className="bg-muted/60 h-3 w-12 rounded-md motion-safe:animate-pulse" />
              </div>
              <div
                className={
                  isLead
                    ? "grid gap-5 md:grid-cols-[minmax(0,1fr)_14rem] md:items-start"
                    : ""
                }
              >
                <div className="flex min-w-0 flex-col gap-2">
                  <div
                    className={`bg-muted rounded-md motion-safe:animate-pulse ${
                      isLead ? "h-10 w-4/5" : "h-7 w-3/5"
                    }`}
                  />
                  <div className="bg-muted/60 h-4 w-full rounded-md motion-safe:animate-pulse" />
                  <div
                    className={`bg-muted/60 h-3 rounded-md motion-safe:animate-pulse ${
                      isLead ? "w-2/3" : "w-2/5"
                    }`}
                  />
                </div>
                {isLead ? (
                  <div className="bg-muted aspect-4/3 w-full border motion-safe:animate-pulse" />
                ) : null}
              </div>
            </div>
          </li>
        );
      })}
    </ul>

    <div className="flex items-center justify-between border-t pt-4">
      <div className="bg-muted h-4 w-16 rounded-md motion-safe:animate-pulse" />
      <div className="bg-muted h-4 w-24 rounded-md motion-safe:animate-pulse" />
      <div className="bg-muted h-4 w-16 rounded-md motion-safe:animate-pulse" />
    </div>
  </div>
);

export default Loading;
