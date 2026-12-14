/**
 * Normalizes a stored Markdown body before it is rendered beside a page title.
 *
 * The page owns the document's only `h1`, so a body that repeats the title loses that line and any
 * other `#` heading is demoted to `##`. Fenced code is skipped, so a shell comment at the start of a
 * line is never mistaken for a heading. Authors keep writing the body's title if they already do;
 * the rendered outline stays valid either way.
 */
export const prepareBody = (bodyMd: string, title: string): string => {
  const lines = bodyMd.split("\n");
  const output: string[] = [];
  let fence: string | null = null;
  let removedTitle = false;

  for (const line of lines) {
    const trimmed = line.trimStart();

    if (fence !== null) {
      output.push(line);

      if (trimmed.startsWith(fence)) {
        fence = null;
      }

      continue;
    }

    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      fence = trimmed.slice(0, 3);
      output.push(line);
      continue;
    }

    const heading = /^#\s+(?<title>.*)$/u.exec(trimmed);

    if (heading !== null) {
      if (!removedTitle && heading.groups?.title?.trim() === title.trim()) {
        removedTitle = true;
        continue;
      }

      output.push(line.replace(/^(?<indent>\s*)#\s+/u, "$<indent>## "));
      continue;
    }

    output.push(line);
  }

  return output.join("\n");
};
