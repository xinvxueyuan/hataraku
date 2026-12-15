/**
 * The shared settings layout already renders the sidebar, so the route-level fallback only fills
 * the content column while a page streams.
 */
export const SettingsSkeleton = () => (
  <section
    aria-busy="true"
    aria-label="正在加载设置"
    className="grid min-w-0 gap-6"
    data-slot="settings-loading"
  >
    <div className="grid gap-2">
      <div className="bg-muted h-9 w-56 max-w-full rounded-md motion-safe:animate-pulse" />
      <div className="bg-muted h-4 w-80 max-w-full rounded-md motion-safe:animate-pulse" />
    </div>
    <div className="grid gap-4 rounded-xl border p-4">
      <div className="bg-muted h-5 w-32 max-w-full rounded-md motion-safe:animate-pulse" />
      <div className="bg-muted/70 h-24 rounded-md motion-safe:animate-pulse" />
      <div className="bg-muted/70 h-24 rounded-md motion-safe:animate-pulse" />
    </div>
  </section>
);
