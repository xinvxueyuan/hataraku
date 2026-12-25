import { checkboxClass, fieldSurface } from "#src/components/admin-styles.ts";
import { movePrimaryAuthor } from "#src/lib/author-order.ts";

export const PostAuthorField = ({
  authors,
  canAssign,
  ids,
  onChange,
  userId,
}: {
  authors: { userId: string; displayName: string }[];
  canAssign: boolean;
  ids: string[];
  onChange: (ids: string[]) => void;
  userId: string;
}) => {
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
              value={ids[0] ?? ""}
            >
              {authors.map((author) => (
                <option key={author.userId} value={author.userId}>
                  {author.displayName}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap gap-3">
            {authors
              .filter((author) => author.userId !== ids[0])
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
