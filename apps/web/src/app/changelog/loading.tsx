import { PageHeadingSkeleton } from "#src/components/page-heading.tsx";

const ENTRIES = [0, 1, 2] as const;
const CHANGES = [0, 1, 2] as const;

/**
 * Changelog skeleton: a version header (version, badge, date), an optional title, and the bullet list
 * each release carries. Entries keep the 1rem gap and the 1.25rem padding of the real card.
 */
const Loading = () => (
  <div
    aria-busy="true"
    className="mx-auto flex w-full max-w-5xl flex-col gap-10"
    data-slot="changelog-loading"
  >
    <span className="sr-only">正在加载更新日志</span>

    <PageHeadingSkeleton />

    <div className="flex flex-col gap-3">
      {ENTRIES.map((entry) => (
        <div className="ba-content-row flex flex-col gap-3 p-5" key={entry}>
          <div className="flex flex-wrap items-baseline gap-3">
            <div className="bg-muted h-6 w-20 rounded-md motion-safe:animate-pulse" />
            <div className="bg-muted/60 h-5 w-16 rounded-full motion-safe:animate-pulse" />
            <div className="bg-muted/60 h-3 w-20 rounded-md motion-safe:animate-pulse" />
          </div>
          <div className="bg-muted/60 h-4 w-1/2 rounded-md motion-safe:animate-pulse" />
          <div className="flex flex-col gap-2">
            {CHANGES.map((change) => (
              <div
                className="bg-muted/60 h-3 w-4/5 rounded-md motion-safe:animate-pulse"
                key={change}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  </div>
);

export default Loading;
