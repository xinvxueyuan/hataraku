import { ContentFrame } from "#src/components/content-frame.tsx";

const ROWS = ["taxonomy-row-1", "taxonomy-row-2", "taxonomy-row-3"] as const;

/** Taxonomy detail skeleton: back link, heading, count and the post rows with thumbnails. */
const Loading = () => (
  <ContentFrame width="reading">
    <div
      aria-busy="true"
      className="flex flex-col gap-6"
      data-slot="taxonomy-loading"
    >
      <span className="sr-only">正在加载分类文章</span>

      <div className="flex flex-col gap-2">
        <div className="bg-muted/60 h-4 w-24 rounded-md motion-safe:animate-pulse" />
        <div className="bg-muted h-11 w-2/3 max-w-md rounded-md motion-safe:animate-pulse" />
        <div className="bg-muted/60 h-4 w-32 rounded-md motion-safe:animate-pulse" />
      </div>

      <div className="flex flex-col gap-5">
        {ROWS.map((row) => (
          <div className="flex gap-4" key={row}>
            <div className="bg-muted hidden aspect-video w-28 shrink-0 border motion-safe:animate-pulse sm:block sm:w-40" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="bg-muted h-5 w-3/4 rounded-md motion-safe:animate-pulse" />
              <div className="bg-muted/60 h-4 w-full rounded-md motion-safe:animate-pulse" />
              <div className="bg-muted/60 h-3 w-2/5 rounded-md motion-safe:animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  </ContentFrame>
);

export default Loading;
