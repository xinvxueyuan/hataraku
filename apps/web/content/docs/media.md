---
title: 相册与照片
description: 相册如何存储、封面如何回退，以及一张照片从上传到画廊的完整路径。
section: 架构
order: 4
updatedAt: 2026-12-15
---

## 两张表

相册与照片分开存储：`albums` 保存标题、日期、标签与封面，`album_photos` 通过 `album_id` 指向相册。外键带 `on delete cascade`，所以删掉一本相册，它的照片一起消失。

封面存的是对象 key，不是 URL。相册没有显式封面时，列表与详情页都会借用第一张照片的缩略图；删除照片时，如果相册封面正好指向它，封面会一起清空，不会留下坏链接。

## 写作后台

相册在 `/settings/admin/albums` 管理，和文章、项目共用同一套写作后台：

- 新建时只填相册信息，保存后再添加照片。
- 照片先通过预签名 URL 直传对象存储，浏览器只把对象 key 交给服务端；上传时会读取像素宽高，画廊可以预留正确的位置。
- 上传对象写入 `Cache-Control: public, max-age=31536000, immutable`：key 带时间戳与随机后缀，上传不会主动复用旧路径，适合长期缓存。
- 顺序保存在 `album_photos.sort_order`，移动照片时提交完整 id 列表，服务端在一个事务里重排。
- 没有尺寸信息的旧照片不会塌陷：画廊给未知尺寸的缩略图一个 4:3 的占位框。

## 渲染

相册列表和详情都通过 `assetUrl` 解析对象 key：配置了媒体主机就走 Next.js 图片优化，绝对 URL 原样通过。详情页的 masonry 网格打开原生 `<dialog>` 查看器，支持方向键、Esc、点击背景关闭和焦点返回。

详情页同时输出 `ImageGallery` 与 `BreadcrumbList` 结构化数据，照片按画廊顺序进入 `image` 列表。

## 链接

相册地址由 `contentPath` 统一生成：有 slug 用 slug，否则用数字 id。纯数字标题生成的 slug 会自动加前缀（例如 `album-2026`），避免和 id 路由撞车。
