import { checkboxClass, fieldSurface } from "#src/components/admin-styles.ts";
import { movePrimaryAuthor } from "#src/lib/author-order.ts";

export interface AuthorOption {
  displayName: string;
  status?: "active" | "inactive";
  userId: string;
}

export const PostAuthorField = ({
  authors,
  canAssign,
  ids,
  onChange,
  userId,
}: {
  authors: AuthorOption[];
  canAssign: boolean;
  ids: string[];
  onChange: (ids: string[]) => void;
  userId: string;
}) => {
  const activeAuthors = authors.filter(
    (author) => author.status !== "inactive"
  );

  const activeIds = new Set(activeAuthors.map((author) => author.userId));
  const currentPrimary = ids[0] ?? "";
  const activePrimary = activeIds.has(currentPrimary) ? currentPrimary : "";

  const inactiveAssigned = ids
    .filter((id) => !activeIds.has(id))
    .map((id) => ({
      author: authors.find((candidate) => candidate.userId === id),
      id,
    }));

  const selectPrimary = (primary: string) => {
    onChange(movePrimaryAuthor(ids, primary));
  };

  return (
    <fieldset className="border-border grid gap-3 rounded-lg border p-4">
      <legend className="px-1 text-sm font-semibold">文章作者</legend>
      {canAssign ? (
        <>
          <label className="grid gap-1 text-sm">
            主作者
            <select
              className={fieldSurface}
              onChange={(event) => {
                selectPrimary(event.target.value);
              }}
              value={activePrimary}
            >
              {activePrimary === "" ? (
                <option disabled value="">
                  选择主作者
                </option>
              ) : null}
              {activeAuthors.map((author) => (
                <option key={author.userId} value={author.userId}>
                  {author.displayName}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap gap-3">
            {activeAuthors
              .filter((author) => author.userId !== activePrimary)
              .map((author) => (
                <label
                  className="flex min-h-11 items-center gap-2 text-sm"
                  key={author.userId}
                >
                  <input
                    checked={ids.includes(author.userId)}
                    className={checkboxClass}
                    type="checkbox"
                    onChange={(event) => {
                      onChange(
                        event.target.checked
                          ? [...ids, author.userId]
                          : ids.filter((id) => id !== author.userId)
                      );
                    }}
                  />
                  {author.displayName}
                </label>
              ))}
          </div>
          {inactiveAssigned.length === 0 ? null : (
            <div className="flex flex-col gap-2">
              <p className="text-muted-foreground text-xs">
                {activePrimary === ""
                  ? "当前主作者已停用，请先选择新的主作者；旧主作者会保留为共同作者。"
                  : "已停用作者仍会阻止保存，请移除后再保存。"}
              </p>
              <div className="flex flex-wrap gap-3">
                {inactiveAssigned.map(({ author, id }) => {
                  const isPrimary = id === currentPrimary;

                  return (
                    <label
                      className="flex min-h-11 items-center gap-2 text-sm"
                      key={id}
                    >
                      <input
                        checked
                        className={checkboxClass}
                        disabled={isPrimary}
                        onChange={() => {
                          onChange(ids.filter((entry) => entry !== id));
                        }}
                        type="checkbox"
                      />
                      {author?.displayName ?? "已停用作者"}
                      {isPrimary ? "（已停用，当前主作者）" : "（已停用）"}
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </>
      ) : (
        <p className="text-muted-foreground text-sm">
          {authors.find((author) => author.userId === userId)?.displayName ??
            "当前作者"}
        </p>
      )}
    </fieldset>
  );
};
