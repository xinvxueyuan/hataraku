const Loading = () => (
  <div
    aria-busy="true"
    className="mx-auto w-full max-w-6xl px-6 py-12"
    data-slot="post-loading"
  >
    <span className="sr-only">正在加载文章</span>

    <div className="flex max-w-prose flex-col gap-3">
      <div className="bg-muted mb-5 h-9 w-4/5 rounded-md motion-safe:animate-pulse" />
      <div className="bg-muted/60 h-4 w-full rounded-md motion-safe:animate-pulse" />
      <div className="bg-muted/60 h-4 w-4/5 rounded-md motion-safe:animate-pulse" />
      <div className="bg-muted/60 h-4 w-3/5 rounded-md motion-safe:animate-pulse" />
    </div>
  </div>
);

export default Loading;
