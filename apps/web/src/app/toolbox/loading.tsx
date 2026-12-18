import { PageHeadingSkeleton } from "#src/components/page-heading.tsx";

const MODULES = [0, 1, 2, 3] as const;

const Loading = () => (
  <div
    aria-busy="true"
    className="mx-auto flex w-full max-w-5xl flex-col gap-10"
    data-slot="toolbox-loading"
  >
    <span className="sr-only">正在加载工具箱</span>
    <PageHeadingSkeleton />

    <div className="flex flex-col gap-3">
      {MODULES.map((module) => (
        <div
          className="ba-content-row grid min-h-24 gap-3 p-5 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center sm:gap-6"
          key={module}
        >
          <div className="bg-muted h-8 w-20 rounded-md motion-safe:animate-pulse" />
          <div className="flex flex-col gap-2">
            <div className="bg-muted/60 h-4 w-full max-w-sm rounded-md motion-safe:animate-pulse" />
            <div className="bg-muted/60 h-4 w-2/3 max-w-xs rounded-md motion-safe:animate-pulse" />
          </div>
          <div className="bg-muted/60 h-5 w-20 rounded-md motion-safe:animate-pulse" />
        </div>
      ))}
    </div>
  </div>
);

export default Loading;
