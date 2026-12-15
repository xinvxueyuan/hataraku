---
title: 内容模型
description: 文章存在数据库里，文档存在于版本控制里，两者为什么不同。
order: 2
section: 架构
updatedAt: 2026-12-15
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

## 订阅与机器端点

RSS 与 Atom 携带全文：正文复用同一套 `:::` 提示块扫描，转成带标签的引用块后由 Markdown 管线渲染为 HTML；作者 HTML 经 `rehype-raw` 解析并由 GitHub sanitize 规则清理，相对链接按文章 URL 绝对化。JSON Feed 带最多 4000 字的纯文本正文，`summary` 是描述或 240 字摘要；`llms.txt` / `llms-full.txt` 面向机器阅读。

Sitemap 的 `lastmod` 按页面自身内容计算：首页与「关于」包含站点资料更新时间，其余没有内容时间的页面留空；分类与标签取各自最新文章。尚未有内容的「微言」「日记」「更新日志」不进入 sitemap，页面本身输出 `noindex, follow`，写入第一条内容后自动恢复。
