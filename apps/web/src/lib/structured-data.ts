/**
 * Schema.org builders for the public pages.
 *
 * Search engines read these blocks independently of the rendered page, so the shapes are plain
 * objects that a unit test can pin without a browser or a database. The `@id` values are stable
 * across pages: an article references the site's Person and WebSite entities by id instead of
 * repeating them, which is what lets a crawler join the graph.
 */

export interface StructuredSiteIdentity {
  author: string;
  description: string;
  email: string;
  name: string;
  title: string;
}

export interface StructuredArticle {
  authors?: readonly { slug: string; displayName: string }[];
  category: { name: string } | null;
  description: string | null;
  publishedAt: Date | null;
  readingMinutes: number | null;
  tags: string[];
  title: string;
  updatedAt: Date | null;
}

export interface PersonSchema {
  "@id": string;
  "@type": "Person";
  description: string;
  email?: string;
  name: string;
  sameAs?: string[];
  url: string;
}

export interface WebsiteSchema {
  "@id": string;
  "@type": "WebSite";
  alternateName: string;
  description: string;
  inLanguage: string;
  name: string;
  potentialAction: {
    "@type": "SearchAction";
    "query-input": string;
    target: {
      "@type": "EntryPoint";
      urlTemplate: string;
    };
  };
  publisher: { "@id": string };
  url: string;
}

export interface ArticleSchema {
  "@id": string;
  "@type": "BlogPosting";
  articleSection?: string;
  author: { "@id": string } | { "@id": string }[];
  dateModified?: string;
  datePublished?: string;
  description?: string;
  headline: string;
  image: string[];
  inLanguage: string;
  isPartOf: { "@id": string };
  keywords?: string;
  mainEntityOfPage: { "@id": string; "@type": "WebPage" };
  name: string;
  publisher: { "@id": string };
  timeRequired?: string;
  url: string;
}

export interface BreadcrumbSchema {
  "@type": "BreadcrumbList";
  itemListElement: {
    "@type": "ListItem";
    item: string;
    name: string;
    position: number;
  }[];
}

export interface TechArticleSchema {
  "@id": string;
  "@type": "TechArticle";
  author: { "@id": string };
  dateModified?: string;
  description?: string;
  headline: string;
  image?: string;
  inLanguage: string;
  isPartOf: { "@id": string };
  mainEntityOfPage: { "@id": string; "@type": "WebPage" };
  name: string;
  publisher: { "@id": string };
  url: string;
}

export interface CollectionPageSchema {
  "@id": string;
  "@type": "CollectionPage";
  description: string;
  inLanguage: string;
  isPartOf: { "@id": string };
  mainEntity: {
    "@type": "ItemList";
    itemListElement: {
      "@type": "ListItem";
      name: string;
      position: number;
      url: string;
    }[];
    numberOfItems: number;
  };
  name: string;
  url: string;
}

export interface CreativeWorkSchema {
  "@id": string;
  "@type": "CreativeWork";
  author: { "@id": string };
  dateModified?: string;
  description?: string;
  image?: string;
  inLanguage: string;
  isPartOf: { "@id": string };
  keywords?: string;
  name: string;
  publisher: { "@id": string };
  url: string;
}

export interface ImageGallerySchema {
  "@id": string;
  "@type": "ImageGallery";
  author: { "@id": string };
  datePublished?: string;
  description?: string;
  image: string[];
  inLanguage: string;
  isPartOf: { "@id": string };
  name: string;
  publisher: { "@id": string };
  url: string;
}

type JsonLdEntity =
  | PersonSchema
  | WebsiteSchema
  | ArticleSchema
  | BreadcrumbSchema
  | TechArticleSchema
  | CollectionPageSchema
  | CreativeWorkSchema
  | ImageGallerySchema;

export interface JsonLdDocument {
  "@context": "https://schema.org";
  "@graph": readonly JsonLdEntity[];
}

const personId = (origin: string): string => `${origin}/#person`;

const websiteId = (origin: string): string => `${origin}/#website`;

export const personSchema = ({
  origin,
  sameAs,
  site,
}: {
  origin: string;
  sameAs: readonly string[];
  site: StructuredSiteIdentity;
}): PersonSchema => {
  const schema: PersonSchema = {
    "@id": personId(origin),
    "@type": "Person",
    description: site.description,
    name: site.author,
    url: origin,
  };

  if (site.email.trim() !== "") {
    schema.email = site.email;
  }

  if (sameAs.length > 0) {
    schema.sameAs = [...sameAs];
  }

  return schema;
};

export const websiteSchema = ({
  locale,
  origin,
  site,
}: {
  locale: string;
  origin: string;
  site: StructuredSiteIdentity;
}): WebsiteSchema => ({
  "@id": websiteId(origin),
  "@type": "WebSite",
  alternateName: site.name,
  description: site.description,
  inLanguage: locale,
  name: site.title,
  potentialAction: {
    "@type": "SearchAction",
    "query-input": "required name=search_term_string",
    target: {
      "@type": "EntryPoint",
      urlTemplate: `${origin}/search?q={search_term_string}`,
    },
  },
  publisher: { "@id": personId(origin) },
  url: origin,
});

export const articleSchema = ({
  image,
  locale,
  origin,
  post,
  url,
}: {
  image: string;
  locale: string;
  origin: string;
  post: StructuredArticle;
  url: string;
}): ArticleSchema => {
  const modified = post.updatedAt ?? post.publishedAt;

  const schema: ArticleSchema = {
    "@id": `${url}#article`,
    "@type": "BlogPosting",
    author:
      (post.authors?.length ?? 0) > 0 && post.authors !== undefined
        ? post.authors.map((author) => ({
            "@id": `${origin}/authors/${author.slug}`,
          }))
        : { "@id": personId(origin) },
    headline: post.title,
    image: [image],
    inLanguage: locale,
    isPartOf: { "@id": websiteId(origin) },
    mainEntityOfPage: { "@id": url, "@type": "WebPage" },
    name: post.title,
    publisher: { "@id": personId(origin) },
    url,
  };

  if (post.category !== null) {
    schema.articleSection = post.category.name;
  }

  if (modified !== null) {
    schema.dateModified = modified.toISOString();
  }

  if (post.publishedAt !== null) {
    schema.datePublished = post.publishedAt.toISOString();
  }

  if (post.description !== null) {
    schema.description = post.description;
  }

  if (post.tags.length > 0) {
    schema.keywords = post.tags.join(", ");
  }

  if (post.readingMinutes !== null) {
    schema.timeRequired = `PT${post.readingMinutes}M`;
  }

  return schema;
};

export const breadcrumbSchema = ({
  items,
}: {
  items: readonly { name: string; url: string }[];
}): BreadcrumbSchema => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem",
    item: item.url,
    name: item.name,
    position: index + 1,
  })),
});

export const techArticleSchema = ({
  description,
  image,
  locale,
  origin,
  title,
  updatedAt,
  url,
}: {
  description?: string;
  image?: string;
  locale: string;
  origin: string;
  title: string;
  updatedAt?: string;
  url: string;
}): TechArticleSchema => {
  const schema: TechArticleSchema = {
    "@id": `${url}#article`,
    "@type": "TechArticle",
    author: { "@id": personId(origin) },
    headline: title,
    inLanguage: locale,
    isPartOf: { "@id": websiteId(origin) },
    mainEntityOfPage: { "@id": url, "@type": "WebPage" },
    name: title,
    publisher: { "@id": personId(origin) },
    url,
  };

  if (description !== undefined) {
    schema.description = description;
  }

  if (image !== undefined) {
    schema.image = image;
  }

  if (updatedAt !== undefined) {
    schema.dateModified = updatedAt;
  }

  return schema;
};

export const collectionPageSchema = ({
  description,
  items,
  locale,
  origin,
  title,
  totalItems,
  url,
}: {
  description: string;
  items: readonly { name: string; url: string }[];
  locale: string;
  origin: string;
  title: string;
  totalItems?: number;
  url: string;
}): CollectionPageSchema => ({
  "@id": `${url}#collection`,
  "@type": "CollectionPage",
  description,
  inLanguage: locale,
  isPartOf: { "@id": websiteId(origin) },
  mainEntity: {
    "@type": "ItemList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      name: item.name,
      position: index + 1,
      url: item.url,
    })),
    numberOfItems: totalItems ?? items.length,
  },
  name: title,
  url,
});

export const creativeWorkSchema = ({
  cover,
  description,
  locale,
  origin,
  tags,
  title,
  updatedAt,
  url,
}: {
  cover?: string | null;
  description?: string | null;
  locale: string;
  origin: string;
  tags?: readonly string[];
  title: string;
  updatedAt?: Date | null;
  url: string;
}): CreativeWorkSchema => {
  const schema: CreativeWorkSchema = {
    "@id": `${url}#work`,
    "@type": "CreativeWork",
    author: { "@id": personId(origin) },
    inLanguage: locale,
    isPartOf: { "@id": websiteId(origin) },
    name: title,
    publisher: { "@id": personId(origin) },
    url,
  };

  if (cover !== undefined && cover !== null && cover !== "") {
    schema.image = cover;
  }

  if (description !== undefined && description !== null && description !== "") {
    schema.description = description;
  }

  if (tags !== undefined && tags.length > 0) {
    schema.keywords = tags.join(", ");
  }

  if (updatedAt !== undefined && updatedAt !== null) {
    schema.dateModified = updatedAt.toISOString();
  }

  return schema;
};

export const imageGallerySchema = ({
  description,
  images,
  locale,
  origin,
  publishedAt,
  title,
  url,
}: {
  description?: string | null;
  images: readonly string[];
  locale: string;
  origin: string;
  publishedAt?: Date | null;
  title: string;
  url: string;
}): ImageGallerySchema => {
  const schema: ImageGallerySchema = {
    "@id": `${url}#gallery`,
    "@type": "ImageGallery",
    author: { "@id": personId(origin) },
    image: [...images],
    inLanguage: locale,
    isPartOf: { "@id": websiteId(origin) },
    name: title,
    publisher: { "@id": personId(origin) },
    url,
  };

  if (description !== undefined && description !== null && description !== "") {
    schema.description = description;
  }

  if (publishedAt !== undefined && publishedAt !== null) {
    schema.datePublished = publishedAt.toISOString();
  }

  return schema;
};
