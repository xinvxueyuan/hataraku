import { ContentFrame } from "#src/components/content-frame.tsx";
import { PageHeadingSkeleton } from "#src/components/page-heading.tsx";

const ENTRIES = ["tag-entry-1", "tag-entry-2", "tag-entry-3"] as const;

/** Micro tag skeleton: the shared page heading and a stack of micro entries. */
const Loading = () => (
  <ContentFrame>
    <div
      aria-busy="true"
      className="flex flex-col gap-6"
      data-slot="micro-tag-loading"
    >
      <span className="sr-only">正在加载标签微言</span>

      <PageHeadingSkeleton />

      <div className="flex flex-col gap-3">
        {ENTRIES.map((entry) => (
          <div className="ba-content-row flex flex-col gap-3 p-5" key={entry}>
            <div className="bg-muted/60 h-3 w-32 rounded-md motion-safe:animate-pulse" />
            <div className="flex flex-col gap-2">
              <div className="bg-muted/60 h-4 w-full rounded-md motion-safe:animate-pulse" />
              <div className="bg-muted/60 h-4 w-4/5 rounded-md motion-safe:animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  </ContentFrame>
);

export default Loading;
