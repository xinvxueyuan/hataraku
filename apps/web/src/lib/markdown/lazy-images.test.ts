import { describe, expect, it } from "vite-plus/test";

import { lazyArticleImages } from "./lazy-images.ts";

const plugin = lazyArticleImages();

describe(lazyArticleImages, () => {
  it("adds lazy defaults to a Markdown image element", () => {
    const properties = {
      alt: "示例",
      src: "/example.svg",
    } satisfies Record<string, string>;

    const tree = {
      children: [{ children: [], properties, tagName: "img", type: "element" }],
      type: "root",
    };

    plugin(tree);

    expect(properties).toStrictEqual({
      alt: "示例",
      decoding: "async",
      loading: "lazy",
      src: "/example.svg",
    });
  });

  it("adds missing defaults to a raw MDX image and keeps explicit ones", () => {
    const attributes = [
      { name: "loading", type: "mdxJsxAttribute", value: "eager" },
    ];

    const tree = {
      children: [
        {
          attributes,
          children: [],
          name: "img",
          type: "mdxJsxFlowElement",
        },
      ],
      type: "root",
    };

    plugin(tree);

    expect(tree.children[0]?.attributes).toStrictEqual([
      { name: "decoding", type: "mdxJsxAttribute", value: "async" },
      { name: "loading", type: "mdxJsxAttribute", value: "eager" },
    ]);
  });

  it("places defaults before spread attributes so author props can override them", () => {
    const spread = {
      name: "loading",
      type: "mdxJsxExpressionAttribute",
      value: "{...props}",
    };

    const tree = {
      children: [
        {
          attributes: [spread],
          children: [],
          name: "img",
          type: "mdxJsxTextElement",
        },
      ],
      type: "root",
    };

    plugin(tree);

    expect(tree.children[0]?.attributes).toStrictEqual([
      { name: "loading", type: "mdxJsxAttribute", value: "lazy" },
      { name: "decoding", type: "mdxJsxAttribute", value: "async" },
      spread,
    ]);
  });
});
