import { ContentFrame } from "#src/components/content-frame.tsx";

const LINES = [
  { key: "note-line-1", width: "w-full" },
  { key: "note-line-2", width: "w-11/12" },
  { key: "note-line-3", width: "w-3/5" },
] as const;

const TILES = [
  { key: "note-tile-1", ratio: "aspect-[4/3]" },
  { key: "note-tile-2", ratio: "aspect-[4/3]" },
  { key: "note-tile-3", ratio: "aspect-[4/3]" },
] as const;

/** Micro note skeleton: back link, meta row, the note body and its image strip. */
const Loading = () => (
  <ContentFrame width="reading">
    <div
      aria-busy="true"
      className="flex flex-col gap-4"
      data-slot="note-loading"
    >
      <span className="sr-only">正在加载微言</span>

      <div className="bg-muted/60 h-4 w-20 rounded-md motion-safe:animate-pulse" />
      <div className="bg-muted/60 h-3 w-40 rounded-md motion-safe:animate-pulse" />

      <div className="flex flex-col gap-3">
        {LINES.map((line) => (
          <div
            className={`bg-muted h-7 rounded-md motion-safe:animate-pulse ${line.width}`}
            key={line.key}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {TILES.map((tile) => (
          <div
            className={`bg-muted border motion-safe:animate-pulse ${tile.ratio}`}
            key={tile.key}
          />
        ))}
      </div>
    </div>
  </ContentFrame>
);

export default Loading;
