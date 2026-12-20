---
title: 上手
description: 这个站点由什么组成，以及本地怎么把它跑起来。
order: 1
section: 入门
updatedAt: 2026-12-20
---

## 技术栈

站点是一个 pnpm monorepo：

- `apps/web` —— Next.js App Router
- `apps/server` —— Hono，挂 Better Auth、oRPC 与公开 OpenAPI 文档
- `apps/mobile` —— Expo（Expo Router）客户端
- `packages/db` —— Drizzle schema 与迁移
- `packages/api` —— oRPC procedure 与公开 OpenAPI 契约
- `packages/auth` —— Better Auth 配置与登录辅助
- `packages/ui` —— 设计 token、图标与 shadcn/ui 组件
- `packages/components` —— 正文展示组件（提示块、代码块、目录等）
- `packages/config` —— TypeScript 预设

## 本地运行

```sh
vp install
docker compose up -d db
vp run db:migrate
vp run dev
```

Web 在 `http://localhost:3000`，API 服务在 `http://localhost:3001`，API 参考文档在
`http://localhost:3000/api`。

浏览器只访问 web 应用：它的 `/rpc` 与 `/api` 路由在进程内直接调用同一套 oRPC 路由、Better Auth
与数据库，没有额外的 HTTP 跳转，所以会话 cookie 是第一方的。`apps/server` 的独立 Hono 服务
（`:3001`）供直接调用 API 的客户端使用：它的 `/api` 参考页与 `/api/spec.json` 发布同一套
公开 API 契约——路径、写作用域与描述一致，但 `servers` 指向各自的服务地址，API 指南链接
（`externalDocs`）只出现在 Web 文档里。

## 移动端

在另一个终端运行：

```sh
vp run dev:mobile
```

Metro 会打印二维码；用同一局域网内的 Expo Go 扫码，或按 `i` / `a` 打开模拟器。开发构建从
Metro 所在机器访问 web 应用，发布构建则读取 `apps/mobile/.env` 里的 `EXPO_PUBLIC_API_URL`。

## 提交前

完整门禁会依次执行路由类型、格式、lint、类型检查、设计约束、兼容性检查、未使用代码检查、
单元与集成测试、浏览器测试、生产构建和移动端导出：

```sh
pnpm run ready
```
