import { ContentFrame } from "#src/components/content-frame.tsx";

/**
 * Diary list skeleton. The `(index)` group scopes this boundary to the list: a `loading.tsx` above
 * the detail routes would commit a 200 response before `notFound()` can answer 404.
 */
const DiaryLoading = () => (
  <ContentFrame>
    <div
      className="flex flex-col gap-8 motion-safe:animate-pulse"
      data-slot="diary-loading"
    >
      <div className="grid gap-3">
        <div className="bg-muted h-12 w-40 rounded-md" />
        <div className="bg-muted h-4 w-72 max-w-full rounded" />
      </div>
      <div className="flex flex-col gap-3">
        {[0, 1, 2].map((index) => (
          <div className="ba-content-row grid gap-2 p-5" key={index}>
            <div className="bg-muted h-3 w-24 rounded" />
            <div className="bg-muted h-5 w-48 rounded" />
            <div className="bg-muted h-4 w-full max-w-2xl rounded" />
          </div>
        ))}
      </div>
    </div>
  </ContentFrame>
);

export default DiaryLoading;
