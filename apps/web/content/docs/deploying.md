---
title: 发布与部署
description: 从本地门禁到线上的一次发布，包含构建与验证步骤。
section: 运维
order: 20
updatedAt: 2026-12-16
---

## 发布前

先跑完整门禁，确保类型、lint、测试与构建都在同一棵树上通过。

```bash
pnpm run ready
```

:::warning 不要在红树上发布
门禁失败时先修代码，不要用跳过测试的方式换取一次「看起来成功」的发布。
:::

发布脚本会在迁移前自动写 gzip `pg_dump` 备份，再应用迁移；不需要再手动备份或执行迁移。
代码与迁移都必须来自同一个提交。

## 发布流水线

生产站点是 Next.js standalone 构建，由 VPS 上的 Caddy 提供服务。发布使用
`.github/workflows/deploy-vps.yml`，只能手动触发：

1. **preflight**：查询 `ci.yml` 是否存在同一 commit SHA 的成功运行；没有就拒绝发布。
2. **build**：安装锁定依赖，生成路由类型，执行 `pnpm run check`，构建 Web，并把
   standalone 产物、静态资源与 `public/` 打包成 `release.tgz`。
3. **deploy**：deploy 用户上传并解压到 `/srv/hataraku/releases/<sha>`，再调用 VPS 上由 root
   一次性安装的 `/usr/local/bin/hataraku-deploy <sha>`。它以 `hataraku` 用户应用数据库迁移，
   再切换 `current` 并重启服务；release 内的代码不会以 root 执行。启动器只有在 `/api/health`
   和 `/REVISION` 都与本次 SHA 一致时才接受切换，失败会恢复上一个 release（首次部署没有可恢复的
   旧版本）。改动启动器后需要用 root 重新安装；工作流会拒绝缺少 `/REVISION` 校验、备份校验、
   发布清理或 `# launcher-version: 5` 标记的旧启动器。上传步骤在解包后创建
   `.next/cache/images` 并设置组写；启动器随后只对整棵发布树做不跟随符号链接的 `chgrp -R`
   与 `chmod -R`，保留组写供 Next 图片优化器缓存缩放结果。
   `/REVISION` 是公开的，SHA 本身已在仓库和部署日志中公开。切换成功后保留 current、上一个
   release 和最新 5 个目录，更旧的会被清理。应用迁移前会先写 gzip `pg_dump` 到
   `/srv/hataraku/backups`，并以 `hataraku` 角色恢复进临时库验证，保留最新 7 份；备份、恢复
   失败或无法验证时则不迁移、不切换。数据库连接凭据目录由 root 创建并写完凭据后才交给
   `hataraku` 用户，避免服务用户在 root 写入期间替换文件或放置符号链接。
4. **smoke**：从 VPS 上由无特权的 `smoke` 用户执行固定命令 `/usr/local/bin/hataraku-smoke`，
   以公开域名重试健康检查、OpenAPI 文档、首页、RSS/Atom/JSON 三套 feed、微言与日记 feed、
   `llms.txt`、manifest、图标与 Turnstile 文档，检查首页的 canonical 与 `og:url`、文章列表
   与文档页的 canonical、40 位 `/REVISION` 以及 `robots.txt` 与 sitemap 中的首页，确认
   `/api/openapi.json/` 和带查询参数的 `/api/posts/` 在尾斜杠下仍返回 200 并携带 CORS，
   `HEAD /api/posts` 保留同样的响应头，页面尾斜杠仍以 308 跳到无斜杠地址，并确认 8 个缺失的
   详情地址（文章、微言、日记、项目、相册、分类、标签、文档）返回 404，而不是 200 的
   not-found 页面。托管 runner 的出口
   会被 Cloudflare 的机器人策略拦截，因此这一步走 VPS 的出口，但仍经过公开域名与 Cloudflare。
   该用户的 key 只能运行这个命令，没有 sudo 或 release 写权限。

启动器的源码是仓库里的 `scripts/hataraku-deploy`，用 root 安装到 `/usr/local/bin`。没有迁移
运行器的旧 release 会跳过迁移直接切换，因此回滚不受影响。更新启动器需要 root，不随 release 自动生效。
`hataraku-smoke` 同样安装自 `scripts/hataraku-smoke`；改动检查项后需要用 root 重新安装，
`.github/workflows/health.yml` 每 6 小时会通过同一个受限命令巡检一次。

工作流需要这些仓库密钥：

- `VPS_HOST`、`VPS_USER`、`VPS_SSH_KEY`、`VPS_KNOWN_HOSTS`（固定的主机公钥）
- `SMOKE_SSH_KEY`（`smoke` 用户的受限密钥）
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`

运行时数据库、认证与邮件配置放在 VPS 的服务环境文件中，不写入仓库。`BETTER_AUTH_URL`、
`NEXT_PUBLIC_MEDIA_BASE_URL` 和 `NEXT_PUBLIC_TURNSTILE_SITE_KEY` 是构建输入：Next 在构建时
生成带 origin 的静态路由，Turnstile 的公开 key 与 CSP 的 Cloudflare 白名单也由构建决定。
没有设置公开 key 的构建不会渲染验证码，也不会开放 Cloudflare 的脚本与 iframe 来源。

## 发布后

- 确认 smoke job 全部通过；
- 打开首页、`/docs` 与 `/login`，检查导航、登录与验证码；
- 检查响应头中的 `Content-Security-Policy` 是否带每次请求的 nonce，以及 HSTS、
  `X-Content-Type-Options` 等基线头是否存在；
- 看一次服务端日志，确认没有 5xx；
- 按 commit SHA 记录发布目录与时间，保留旧 release 以便对照和回滚。
