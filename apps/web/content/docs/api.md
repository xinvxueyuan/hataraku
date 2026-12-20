---
title: API 使用指南
description: 夜行栈公开 API：匿名读接口、令牌写接口、鉴权、跨域边界与错误码。
section: 集成
order: 10
updatedAt: 2026-12-19
---

# API 使用指南

夜行栈对外提供一份公开 HTTP API：公开数据可以匿名读取；文章、微言、项目与更新日志可以由带作用域的 Bearer 令牌写入。站内页面、后台与手机端走的是另一条第一方通道，不属于本文档承诺的对外契约。

## 两条通道的边界

| 使用方              | 通道                         | 是否对外契约           |
| ------------------- | ---------------------------- | ---------------------- |
| 站内 Web（同源）    | oRPC（进程内 / 同源 `/rpc`） | 否                     |
| 手机端（第一方）    | oRPC over HTTP（`/rpc`）     | 否，仅第一方客户端使用 |
| 第三方 / 外部消费者 | OpenAPI（`/api/*`）          | 是，含匿名读与令牌写   |

oRPC 是站内与第一方客户端的通道；它的调用方式与示例不构成对外承诺，也不在本文档中给出。外部消费者请只使用下面的 OpenAPI 面。

## 规范文档

- 参考 UI：`/api`
- OpenAPI 3.1 文档：`/api/openapi.json`（`/api/spec.json` 等价）
- 文档包含对外公开的读接口与带令牌的写接口；后台管理、会话接口与 `/api/auth/*` 不在其中。

## 基础地址

部署域名由站点配置决定，本文不写死域名。规范文档的 `servers` 由站点配置的 origin（`BETTER_AUTH_URL`）推导；未配置时回退到请求的 host，形如：

```text
GET <当前站点 origin>/api/...
```

## 鉴权

读接口不需要凭证。写接口要求：

```http
Authorization: Bearer hkr_...
```

在站点的 `/settings/api` 创建令牌，选择作用域；明文只在创建完成时显示一次。令牌可以设置过期时间，也可以随时吊销。

| 作用域            | 允许的写入 |
| ----------------- | ---------- |
| `posts:write`     | 文章       |
| `notes:write`     | 微言       |
| `projects:write`  | 项目       |
| `changelog:write` | 更新日志   |

缺失、过期或已吊销的令牌返回 `401`；令牌有效但缺少所需作用域返回 `403`。

## 读接口

全部为 `GET`，无需鉴权。同一个地址也接受 `HEAD`：状态与响应头和 `GET` 一致，响应体为空。
`/api/...` 末尾多一个斜杠与不带斜杠等价，不会被重定向，跨域头也保持不变。参数以规范文档为准；
列表参数既可以用重复的键（`tagSlugs=git&tagSlugs=windows`），也可以只给一个值（`tagSlugs=git`），
规范文档以 `form` 风格（`explode: true`）发布这类参数。

| 路径                            | 用途                                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `/api/health`                   | 服务健康检查                                                                                                 |
| `/api/posts`                    | 分页列出已发布文章（`page`、`pageSize`、`categorySlug`、`tagSlugs`、`featuredOnly`、`orderBy`、`direction`） |
| `/api/posts/{segment}`          | 按 id 或 slug 读取文章                                                                                       |
| `/api/posts/{segment}/adjacent` | 相邻文章                                                                                                     |
| `/api/posts/{segment}/related`  | 相关文章（`limit` 1–10，默认 3）                                                                             |
| `/api/taxonomy`                 | 分类与标签总览                                                                                               |
| `/api/taxonomy/categories`      | 分类及文章数                                                                                                 |
| `/api/taxonomy/tags`            | 标签及文章数（`minCount`、`orderBy`）                                                                        |
| `/api/search`                   | 全文搜索站内内容（`q`、`page`、`pageSize`）                                                                  |
| `/api/site`                     | 站点资料                                                                                                     |
| `/api/micro`                    | 微言列表                                                                                                     |
| `/api/micro/{slug}`             | 按 slug 读取一条微言                                                                                         |
| `/api/projects`                 | 项目列表（`status`、`featuredOnly`、分页）                                                                   |
| `/api/projects/{slug}`          | 项目详情                                                                                                     |
| `/api/changelog`                | 更新日志（`highlightOnly`、分页）                                                                            |
| `/api/friends`                  | 友链                                                                                                         |
| `/api/skills`                   | 技能                                                                                                         |
| `/api/tools`                    | 工具（`category`、`featuredOnly`、分页）                                                                     |
| `/api/albums`                   | 相册列表（`tag`、分页）                                                                                      |
| `/api/albums/{segment}`         | 按 id 或 slug 读取相册与照片                                                                                 |
| `/api/devices`                  | 设备                                                                                                         |
| `/api/diary`                    | 日记（`tag`、`from`、`to`、分页）                                                                            |
| `/api/diary/{slug}`             | 按 slug 读取单篇日记                                                                                         |
| `/api/timeline`                 | 时间线（`category`、分页）                                                                                   |

分页接口返回 `{ items, page, pageSize, total, totalPages }`；时间字段是 ISO 8601 字符串。
`{segment}` 表示该资源接受的 id 或 slug；具体约束以规范文档为准。

## 写接口

写接口需要上表中的对应作用域，字段与响应以规范文档为准。

| 方法与路径                       | 作用域            | 用途         |
| -------------------------------- | ----------------- | ------------ |
| `POST /api/posts`                | `posts:write`     | 创建文章     |
| `PATCH /api/posts/{id}`          | `posts:write`     | 更新文章     |
| `POST /api/posts/{id}/publish`   | `posts:write`     | 发布文章     |
| `POST /api/posts/{id}/unpublish` | `posts:write`     | 撤回文章     |
| `POST /api/notes`                | `notes:write`     | 创建微言     |
| `PATCH /api/notes/{id}`          | `notes:write`     | 更新微言     |
| `POST /api/projects`             | `projects:write`  | 创建项目     |
| `PATCH /api/projects/{id}`       | `projects:write`  | 更新项目     |
| `POST /api/changelog`            | `changelog:write` | 创建更新日志 |

## curl 示例

```bash
BASE="https://<当前站点域名>"
curl "$BASE/api/posts?page=1&pageSize=5"
curl "$BASE/api/posts/<slug>"
curl "$BASE/api/search?q=限流"
curl "$BASE/api/taxonomy"

TOKEN="hkr_..."
curl -X POST "$BASE/api/posts" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"标题","bodyMd":"正文"}'
```

## 跨域（CORS）

- 公开读端点（上表与规范文档）允许任意源的 `GET` 与 `HEAD`；预检 `OPTIONS` 只公布 `GET, HEAD, OPTIONS`。
- 写接口虽然有文档和令牌鉴权，但不返回跨域许可：浏览器网页不能直接跨域写入，服务端、命令行和原生客户端可以。
- 后台接口与 `/api/auth/*` 也不返回跨域许可。
- 第一方通道 `/rpc` 不向网页开放跨域；原生 App 走 HTTP 不受浏览器 CORS 限制。
- 公开读数据不携带凭证，因此允许任意源，且不返回 `Access-Control-Allow-Credentials`。

## 错误码

| 状态码 | 场景                                 |
| ------ | ------------------------------------ |
| 200    | 成功                                 |
| 400    | 参数不合法（分页越界、类型不匹配等） |
| 401    | 写接口缺少、过期或已吊销的令牌       |
| 403    | 令牌有效，但缺少该接口需要的作用域   |
| 404    | 路径或资源不存在（含未公开的路径）   |
| 500    | 服务端错误                           |

错误响应体是 oRPC 的标准错误 JSON，含 `code` 与 `message`；字段以实际响应为准。

## 限流

公开读接口与令牌写入目前没有站点级限流。认证端点由 Better Auth 的限流机制保护，不属于本文档描述的公开 API。

## 缓存与更新

规范文档在服务进程内缓存，不随每次请求重新生成；代码或路由元数据变化在部署（或本地开发热更新）后生效。数据库内容变化不影响文档本身。
