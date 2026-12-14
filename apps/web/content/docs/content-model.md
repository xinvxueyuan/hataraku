---
title: 内容模型
description: 文章存在数据库里，文档存在于版本控制里，两者为什么不同。
order: 2
section: 架构
updatedAt: 2026-10-20
---

## 文章在 Postgres

文章是**数据**：它们有草稿状态、发布时间、浏览量、标签与搜索结果。这些都需要查询、排序与索引，所以它们存在 Postgres 里，通过后台编辑。

正文是 MDX，渲染时由 `renderMdxWithToc` 编译。因为正文来自数据库，它会经过一道守卫：模块语法与动态求值在编译前就被拒绝。

## 文档在文件里

文档是**代码的一部分**：它随仓库演进，和实现一起被 review。所以它由 Velite 从 `content/docs` 收集，frontmatter 由 Zod 校验。

| 内容 | 位置           | 渲染               |
| ---- | -------------- | ------------------ |
| 文章 | Postgres       | `renderMdxWithToc` |
| 文档 | `content/docs` | `renderMdxWithToc` |

两者共用同一个渲染器与同一组插件，避免出现两套行为不一致的管线。

## 微言与相册

微言存在 `micro_posts`，正文是纯文本，所以按作者输入的换行原样显示，不经过 MDX。它有自己的标签页 `/notes/tag/<tag>`，因为微言标签是行上的数组，不属于文章的标签表。

相册与照片在 `albums` / `album_photos`，详情见[「相册与照片」](/docs/media)。
