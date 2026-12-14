import { ContentFrame } from "#src/components/content-frame.tsx";

const LINES = [
  { key: "diary-line-1", width: "w-full" },
  { key: "diary-line-2", width: "w-11/12" },
  { key: "diary-line-3", width: "w-full" },
  { key: "diary-line-4", width: "w-2/3" },
] as const;

/** Diary entry skeleton: back link, date and weather row, title, body and the photo strip. */
const Loading = () => (
  <ContentFrame width="reading">
    <div
      aria-busy="true"
      className="flex flex-col gap-8"
      data-slot="diary-loading"
    >
      <span className="sr-only">正在加载日记</span>

      <div className="flex flex-col gap-4">
        <div className="bg-muted/60 h-4 w-24 rounded-md motion-safe:animate-pulse" />
        <div className="bg-muted/60 h-3 w-52 rounded-md motion-safe:animate-pulse" />
        <div className="bg-muted h-10 w-3/4 max-w-md rounded-md motion-safe:animate-pulse" />
        <div className="flex flex-wrap gap-2">
          <div className="bg-muted/60 h-5 w-14 rounded-full motion-safe:animate-pulse" />
          <div className="bg-muted/60 h-5 w-16 rounded-full motion-safe:animate-pulse" />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {LINES.map((line) => (
          <div
            className={`bg-muted/60 h-4 rounded-md motion-safe:animate-pulse ${line.width}`}
            key={line.key}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="bg-muted aspect-[4/3] border motion-safe:animate-pulse" />
        <div className="bg-muted aspect-[4/3] border motion-safe:animate-pulse" />
      </div>
    </div>
  </ContentFrame>
);

export default Loading;
