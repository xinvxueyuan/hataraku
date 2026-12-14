import { ContentFrame } from "#src/components/content-frame.tsx";

const BODY = [
  { key: "project-line-1", width: "w-full" },
  { key: "project-line-2", width: "w-11/12" },
  { key: "project-line-3", width: "w-full" },
  { key: "project-line-4", width: "w-4/5" },
] as const;

/** Project detail skeleton: breadcrumb, cover, title row, description, tags and the body. */
const Loading = () => (
  <ContentFrame width="reading">
    <div
      aria-busy="true"
      className="flex flex-col gap-8"
      data-slot="project-loading"
    >
      <span className="sr-only">正在加载项目</span>

      <div className="bg-muted/60 h-4 w-32 rounded-md motion-safe:animate-pulse" />

      <div className="flex flex-col gap-5">
        <div className="bg-muted aspect-video w-full border motion-safe:animate-pulse" />
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-muted h-12 w-2/3 max-w-md rounded-md motion-safe:animate-pulse" />
          <div className="bg-muted/60 h-6 w-16 shrink-0 rounded-full motion-safe:animate-pulse" />
        </div>
        <div className="flex flex-col gap-2">
          <div className="bg-muted/60 h-4 w-full rounded-md motion-safe:animate-pulse" />
          <div className="bg-muted/60 h-4 w-3/5 rounded-md motion-safe:animate-pulse" />
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="bg-muted/60 h-5 w-14 rounded-full motion-safe:animate-pulse" />
          <div className="bg-muted/60 h-5 w-16 rounded-full motion-safe:animate-pulse" />
          <div className="bg-muted/60 h-5 w-12 rounded-full motion-safe:animate-pulse" />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {BODY.map((line) => (
          <div
            className={`bg-muted/60 h-4 rounded-md motion-safe:animate-pulse ${line.width}`}
            key={line.key}
          />
        ))}
      </div>
    </div>
  </ContentFrame>
);

export default Loading;
