import { describe, expect, it } from "vite-plus/test";

import {
  articleSchema,
  breadcrumbSchema,
  collectionPageSchema,
  creativeWorkSchema,
  imageGallerySchema,
  personSchema,
  techArticleSchema,
  websiteSchema,
} from "./structured-data.ts";

const site = {
  author: "Ada",
  description: "写代码，也写长文。",
  email: "ada@example.com",
  name: "夜行栈",
  tagline: "白天构建，夜晚沉思。",
  title: "夜行栈 NightStack",
};

const origin = "https://example.com";

describe(personSchema, () => {
  it("identifies the author and the profiles a crawler may join", () => {
    expect(
      personSchema({
        origin,
        sameAs: ["https://github.com/ada"],
        site,
      })
    ).toStrictEqual({
      "@id": "https://example.com/#person",
      "@type": "Person",
      description: "写代码，也写长文。",
      email: "ada@example.com",
      name: "Ada",
      sameAs: ["https://github.com/ada"],
      url: "https://example.com",
    });
  });

  it("omits empty contact fields instead of publishing blank strings", () => {
    expect(
      personSchema({
        origin,
        sameAs: [],
        site: { ...site, email: "" },
      })
    ).toStrictEqual({
      "@id": "https://example.com/#person",
      "@type": "Person",
      description: "写代码，也写长文。",
      name: "Ada",
      url: "https://example.com",
    });
  });
});

describe(websiteSchema, () => {
  it("publishes the site identity and its search action", () => {
    expect(websiteSchema({ locale: "zh-CN", origin, site })).toStrictEqual({
      "@id": "https://example.com/#website",
      "@type": "WebSite",
      alternateName: "夜行栈",
      description: "写代码，也写长文。",
      inLanguage: "zh-CN",
      name: "夜行栈 NightStack",
      potentialAction: {
        "@type": "SearchAction",
        "query-input": "required name=search_term_string",
        target: {
          "@type": "EntryPoint",
          urlTemplate: "https://example.com/search?q={search_term_string}",
        },
      },
      publisher: { "@id": "https://example.com/#person" },
      url: "https://example.com",
    });
  });
});

describe(articleSchema, () => {
  const post = {
    category: { name: "工程", slug: "engineering" },
    description: "把渲染边界画清楚。",
    publishedAt: new Date("2026-12-10T01:00:00.000Z"),
    readingMinutes: 9,
    tags: ["nextjs", "性能"],
    title: "重新画一遍渲染边界",
    updatedAt: new Date("2026-12-12T02:00:00.000Z"),
  };

  it("describes an article with ISO dates, its author and its reading time", () => {
    expect(
      articleSchema({
        image: "https://example.com/api/og?title=post",
        locale: "zh-CN",
        origin,
        post,
        url: "https://example.com/blog/render-boundaries",
      })
    ).toStrictEqual({
      "@id": "https://example.com/blog/render-boundaries#article",
      "@type": "BlogPosting",
      articleSection: "工程",
      author: { "@id": "https://example.com/#person" },
      dateModified: "2026-12-12T02:00:00.000Z",
      datePublished: "2026-12-10T01:00:00.000Z",
      description: "把渲染边界画清楚。",
      headline: "重新画一遍渲染边界",
      image: ["https://example.com/api/og?title=post"],
      inLanguage: "zh-CN",
      isPartOf: { "@id": "https://example.com/#website" },
      keywords: "nextjs, 性能",
      mainEntityOfPage: {
        "@id": "https://example.com/blog/render-boundaries",
        "@type": "WebPage",
      },
      name: "重新画一遍渲染边界",
      publisher: { "@id": "https://example.com/#person" },
      timeRequired: "PT9M",
      url: "https://example.com/blog/render-boundaries",
    });
  });

  it("drops optional fields that do not exist yet", () => {
    const sparse = {
      ...post,
      category: null,
      description: null,
      publishedAt: null,
      readingMinutes: null,
      tags: [],
      updatedAt: null,
    };

    const schema = articleSchema({
      image: "https://example.com/api/og?title=post",
      locale: "zh-CN",
      origin,
      post: sparse,
      url: "https://example.com/blog/draft",
    });

    expect(Object.keys(schema).toSorted()).toStrictEqual([
      "@id",
      "@type",
      "author",
      "headline",
      "image",
      "inLanguage",
      "isPartOf",
      "mainEntityOfPage",
      "name",
      "publisher",
      "url",
    ]);
  });
});

describe(breadcrumbSchema, () => {
  it("walks home, the writing index and the article", () => {
    expect(
      breadcrumbSchema({
        items: [
          { name: "首页", url: "https://example.com/" },
          { name: "写作", url: "https://example.com/blog" },
          {
            name: "重新画一遍渲染边界",
            url: "https://example.com/blog/render-boundaries",
          },
        ],
      })
    ).toStrictEqual({
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          item: "https://example.com/",
          name: "首页",
          position: 1,
        },
        {
          "@type": "ListItem",
          item: "https://example.com/blog",
          name: "写作",
          position: 2,
        },
        {
          "@type": "ListItem",
          item: "https://example.com/blog/render-boundaries",
          name: "重新画一遍渲染边界",
          position: 3,
        },
      ],
    });
  });
});

describe(techArticleSchema, () => {
  it("describes a repository doc as a technical article", () => {
    expect(
      techArticleSchema({
        description: "代码块、表格与锚点。",
        image:
          "https://example.com/api/og?title=%E5%86%99%E4%BD%9C%E4%B8%8E%E6%8E%92%E7%89%88",
        locale: "zh-CN",
        origin,
        title: "写作与排版",
        updatedAt: "2026-10-21T00:00:00.000Z",
        url: "https://example.com/docs/authoring",
      })
    ).toStrictEqual({
      "@id": "https://example.com/docs/authoring#article",
      "@type": "TechArticle",
      author: { "@id": "https://example.com/#person" },
      dateModified: "2026-10-21T00:00:00.000Z",
      description: "代码块、表格与锚点。",
      headline: "写作与排版",
      image:
        "https://example.com/api/og?title=%E5%86%99%E4%BD%9C%E4%B8%8E%E6%8E%92%E7%89%88",
      inLanguage: "zh-CN",
      isPartOf: { "@id": "https://example.com/#website" },
      mainEntityOfPage: {
        "@id": "https://example.com/docs/authoring",
        "@type": "WebPage",
      },
      name: "写作与排版",
      publisher: { "@id": "https://example.com/#person" },
      url: "https://example.com/docs/authoring",
    });
  });

  it("omits fields a doc has not set", () => {
    const schema = techArticleSchema({
      locale: "zh-CN",
      origin,
      title: "占位文档",
      url: "https://example.com/docs/placeholder",
    });

    expect(Object.keys(schema).toSorted()).toStrictEqual([
      "@id",
      "@type",
      "author",
      "headline",
      "inLanguage",
      "isPartOf",
      "mainEntityOfPage",
      "name",
      "publisher",
      "url",
    ]);
  });
});

describe(collectionPageSchema, () => {
  it("lists the visible entries with stable positions", () => {
    expect(
      collectionPageSchema({
        description: "站点的实现文档。",
        items: [
          { name: "开始", url: "https://example.com/docs/start" },
          { name: "写作", url: "https://example.com/docs/authoring" },
        ],
        locale: "zh-CN",
        origin,
        title: "文档",
        url: "https://example.com/docs",
      })
    ).toStrictEqual({
      "@id": "https://example.com/docs#collection",
      "@type": "CollectionPage",
      description: "站点的实现文档。",
      inLanguage: "zh-CN",
      isPartOf: { "@id": "https://example.com/#website" },
      mainEntity: {
        "@type": "ItemList",
        itemListElement: [
          {
            "@type": "ListItem",
            name: "开始",
            position: 1,
            url: "https://example.com/docs/start",
          },
          {
            "@type": "ListItem",
            name: "写作",
            position: 2,
            url: "https://example.com/docs/authoring",
          },
        ],
        numberOfItems: 2,
      },
      name: "文档",
      url: "https://example.com/docs",
    });
  });
});

describe(creativeWorkSchema, () => {
  it("describes a project with its cover, tags and update time", () => {
    expect(
      creativeWorkSchema({
        cover: "https://cdn.example.com/projects/hataraku.webp",
        description: "个人内容系统。",
        locale: "zh-CN",
        origin,
        tags: ["nextjs", "typescript"],
        title: "Hataraku",
        updatedAt: new Date("2026-12-12T02:00:00.000Z"),
        url: "https://example.com/projects/hataraku",
      })
    ).toStrictEqual({
      "@id": "https://example.com/projects/hataraku#work",
      "@type": "CreativeWork",
      author: { "@id": "https://example.com/#person" },
      dateModified: "2026-12-12T02:00:00.000Z",
      description: "个人内容系统。",
      image: "https://cdn.example.com/projects/hataraku.webp",
      inLanguage: "zh-CN",
      isPartOf: { "@id": "https://example.com/#website" },
      keywords: "nextjs, typescript",
      name: "Hataraku",
      publisher: { "@id": "https://example.com/#person" },
      url: "https://example.com/projects/hataraku",
    });
  });

  it("omits optional fields that are not set", () => {
    const schema = creativeWorkSchema({
      locale: "zh-CN",
      origin,
      title: "占位项目",
      url: "https://example.com/projects/placeholder",
    });

    expect(Object.keys(schema).toSorted()).toStrictEqual([
      "@id",
      "@type",
      "author",
      "inLanguage",
      "isPartOf",
      "name",
      "publisher",
      "url",
    ]);
  });
});

describe(imageGallerySchema, () => {
  it("describes an album with its photos and publication date", () => {
    expect(
      imageGallerySchema({
        description: "京都的冬天。",
        images: [
          "https://cdn.example.com/albums/kyoto/1.webp",
          "https://cdn.example.com/albums/kyoto/2.webp",
        ],
        locale: "zh-CN",
        origin,
        publishedAt: new Date("2026-01-02T00:00:00.000Z"),
        title: "京都",
        url: "https://example.com/albums/kyoto",
      })
    ).toStrictEqual({
      "@id": "https://example.com/albums/kyoto#gallery",
      "@type": "ImageGallery",
      author: { "@id": "https://example.com/#person" },
      datePublished: "2026-01-02T00:00:00.000Z",
      description: "京都的冬天。",
      image: [
        "https://cdn.example.com/albums/kyoto/1.webp",
        "https://cdn.example.com/albums/kyoto/2.webp",
      ],
      inLanguage: "zh-CN",
      isPartOf: { "@id": "https://example.com/#website" },
      name: "京都",
      publisher: { "@id": "https://example.com/#person" },
      url: "https://example.com/albums/kyoto",
    });
  });

  it("omits optional fields that are not set", () => {
    const schema = imageGallerySchema({
      images: [],
      locale: "zh-CN",
      origin,
      title: "空相册",
      url: "https://example.com/albums/empty",
    });

    expect(Object.keys(schema).toSorted()).toStrictEqual([
      "@id",
      "@type",
      "author",
      "image",
      "inLanguage",
      "isPartOf",
      "name",
      "publisher",
      "url",
    ]);
  });
});
