/** A micro post's one-line title: its content, whitespace-collapsed and bounded. */
export const microTitle = (content: string, maxLength = 80): string => {
  const plain = content.replaceAll(/\s+/gu, " ").trim();

  if (plain === "") {
    return "微言";
  }

  return plain.length > maxLength ? `${plain.slice(0, maxLength)}…` : plain;
};
