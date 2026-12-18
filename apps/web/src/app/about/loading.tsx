const STATS = [0, 1, 2, 3] as const;
const TIMELINE = [0, 1, 2] as const;
const PLACES = [0, 1, 2, 3, 4, 5] as const;

/**
 * About skeleton.
 *
 * Four bands, in the order the page reads them: the profile card (avatar plus identity lines), the
 * four-up stat grid, the timeline ruled by its left border, and the two-column places shelf.
 */
const Loading = () => (
  <div
    aria-busy="true"
    className="mx-auto flex w-full max-w-5xl flex-col gap-10"
    data-slot="about-loading"
  >
    <span className="sr-only">正在加载站点介绍</span>

    <div className="border-border border-b pb-10">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="bg-muted size-20 shrink-0 rounded-3xl motion-safe:animate-pulse sm:size-24" />
        <div className="flex flex-col gap-2">
          <div className="bg-muted h-12 w-52 max-w-full rounded-md motion-safe:animate-pulse" />
          <div className="bg-muted/60 h-4 w-56 max-w-full rounded-md motion-safe:animate-pulse" />
          <div className="bg-muted/60 h-4 w-full rounded-md motion-safe:animate-pulse" />
          <div className="bg-muted/60 h-4 w-2/3 rounded-md motion-safe:animate-pulse" />
        </div>
      </div>
    </div>

    <section className="flex flex-col gap-4">
      <div className="bg-muted h-6 w-24 rounded-md motion-safe:animate-pulse" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STATS.map((stat) => (
          <div
            className="flex h-full items-center justify-between gap-3 py-2"
            key={stat}
          >
            <div className="bg-muted/60 h-4 w-12 rounded-md motion-safe:animate-pulse" />
            <div className="bg-muted/60 h-5 w-8 rounded-full motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </section>

    <section className="flex flex-col gap-4">
      <div className="bg-muted h-6 w-24 rounded-md motion-safe:animate-pulse" />
      <div className="border-border flex flex-col gap-5 border-l pl-6">
        {TIMELINE.map((entry) => (
          <div className="flex flex-col gap-2" key={entry}>
            <div className="flex flex-wrap items-baseline gap-3">
              <div className="bg-muted/60 h-3 w-20 rounded-md motion-safe:animate-pulse" />
              <div className="bg-muted h-5 w-1/3 rounded-md motion-safe:animate-pulse" />
            </div>
            <div className="bg-muted/60 h-4 w-full rounded-md motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </section>

    <section className="flex flex-col gap-4">
      <div className="bg-muted h-6 w-16 rounded-md motion-safe:animate-pulse" />
      <div className="grid gap-3 sm:grid-cols-2">
        {PLACES.map((place) => (
          <div
            className="ba-content-row flex h-full flex-col gap-2 p-4"
            key={place}
          >
            <div className="bg-muted h-5 w-1/3 rounded-md motion-safe:animate-pulse" />
            <div className="bg-muted/60 h-4 w-4/5 rounded-md motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </section>
  </div>
);

export default Loading;
