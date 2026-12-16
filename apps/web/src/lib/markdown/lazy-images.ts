/**
 * The part of the rehype/MDX tree this walk changes. Markdown images arrive as HAST elements;
 * author-written JSX images arrive as MDX JSX nodes with an attribute list instead.
 */
interface Attribute {
  name?: string;
  type?: string;
  value?: unknown;
}

type PropertyValue = boolean | number | string | undefined;

interface ImageProperties {
  decoding?: string;
  loading?: string;
  [name: string]: PropertyValue;
}

interface Tree {
  attributes?: Attribute[];
  children?: Tree[];
  name?: string;
  properties?: ImageProperties;
  tagName?: string;
  type: string;
}

const addElementDefaults = (node: Tree): void => {
  const properties = node.properties ?? {};

  properties.loading ??= "lazy";
  properties.decoding ??= "async";

  node.properties = properties;
};

const addJsxDefaults = (node: Tree): void => {
  const attributes = node.attributes ?? [];
  const defaults: Attribute[] = [];

  const hasAttribute = (name: string): boolean =>
    attributes.some(
      (attribute) =>
        attribute.type === "mdxJsxAttribute" && attribute.name === name
    );

  if (!hasAttribute("loading")) {
    defaults.push({
      name: "loading",
      type: "mdxJsxAttribute",
      value: "lazy",
    });
  }

  if (!hasAttribute("decoding")) {
    defaults.push({
      name: "decoding",
      type: "mdxJsxAttribute",
      value: "async",
    });
  }

  if (defaults.length > 0) {
    // Defaults go first so author attributes, including spread props, win on merge.
    node.attributes = [...defaults, ...attributes];
  }
};

const walk = (node: Tree): void => {
  if (node.type === "element" && node.tagName === "img") {
    addElementDefaults(node);
  }

  if (
    (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
    node.name === "img"
  ) {
    addJsxDefaults(node);
  }

  for (const child of node.children ?? []) {
    walk(child);
  }
};

/**
 * Gives article images lazy-loading defaults at the rendered tree, which covers both Markdown
 * images and author-written JSX. An explicit attribute always wins, so an image that must load
 * eagerly keeps that choice.
 */
export const lazyArticleImages = () => (tree: Tree) => {
  for (const child of tree.children ?? []) {
    walk(child);
  }
};
