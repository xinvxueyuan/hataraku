import { PageHeadingSkeleton } from "#src/components/page-heading.tsx";

const HITS = [0, 1, 2, 3] as const;

const Loading = () => (
  <div
    aria-busy="true"
    className="mx-auto flex w-full max-w-5xl flex-col gap-10"
    data-slot="search-loading"
  >
    <span className="sr-only">正在搜索</span>

    <PageHeadingSkeleton />

    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex w-full items-center gap-2">
        <div className="bg-muted/60 h-10 flex-1 rounded-md border motion-safe:animate-pulse" />
        <div className="bg-muted/60 h-10 w-16 shrink-0 rounded-md border motion-safe:animate-pulse" />
      </div>
    </div>

    <div className="bg-muted/60 h-5 w-24 rounded-md motion-safe:animate-pulse" />

    <div className="flex flex-col gap-3">
      {HITS.map((hit) => (
        <div className="ba-content-row flex flex-col gap-2 p-4" key={hit}>
          <div className="bg-muted h-6 w-2/3 rounded-md motion-safe:animate-pulse" />
          <div className="bg-muted/60 h-4 w-full rounded-md motion-safe:animate-pulse" />
          <div className="bg-muted/60 h-4 w-4/5 rounded-md motion-safe:animate-pulse" />
          <div className="flex flex-wrap gap-3">
            <div className="bg-muted/60 h-3 w-16 rounded-md motion-safe:animate-pulse" />
            <div className="bg-muted/60 h-3 w-20 rounded-md motion-safe:animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export default Loading;
