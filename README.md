# hataraku

Next.js · Hono · oRPC · PostgreSQL · Drizzle · Better Auth · Expo · Node, on [Vite+](https://viteplus.dev).

| Layer     | Choice                                                                   |
| --------- | ------------------------------------------------------------------------ |
| Framework | Next.js 16 App Router, React 19 with React Compiler, typed routes        |
| Data      | TanStack Query, prefetched in Server Components and hydrated, Tailwind 4 |
| Backend   | Hono on Node.js 26                                                       |
| API       | oRPC (end-to-end types, no codegen) plus OpenAPI at `/api`               |
| Database  | PostgreSQL 18, Drizzle ORM v1                                            |
| Auth      | Better Auth, email and password, sessions in PostgreSQL                  |
| UI        | shadcn/ui on Base UI, in `packages/ui`                                   |
| Mobile    | Expo SDK 58 with Expo Router and Uniwind (Tailwind CSS 4)                |
| Toolchain | Vite+ (`vp`): lint, format, type check, test; Next.js builds the app     |

## Getting started

```sh
vp install
docker compose up -d db   # or point DATABASE_URL at any Postgres
vp run db:migrate
vp run dev
vp run dev:mobile         # in a second terminal
```

Open http://localhost:3000 and create an account. API docs are at http://localhost:3000/api.

`vp run dev:mobile` prints a QR code: scan it with Expo Go on a phone on the same network as this machine, or press `i` or `a` for a simulator. The app reaches the web app on port 3000 of this machine, so let the firewall pass it. That origin serves `/rpc`, Better Auth at `/api/auth`, and the `/turnstile` document that lets the native login screen run Cloudflare Turnstile in a WebView. A release build takes the same origin from `EXPO_PUBLIC_API_URL` in `apps/mobile/.env`.

## Environment

Each app loads the `.env` in its directory. Project creation wrote them with the values below and generated a unique `BETTER_AUTH_SECRET`. Git ignores these files. For a fresh clone, recreate them from these examples and fill in the empty `BETTER_AUTH_SECRET` with the output of `openssl rand -base64 32`; the server rejects an unset secret.

The web app serves the API and Better Auth in process, so it needs the same database and auth
configuration as the standalone server: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`,
and every optional auth setting the deployment uses (`ADMIN_EMAILS`, `TURNSTILE_SECRET_KEY`,
`EMAIL_FROM`, `RESEND_API_KEY`, `AUTH_SIGN_IN_MAX_ATTEMPTS`, `AUTH_SIGN_UP_MAX_ATTEMPTS`).
`apps/server/.env` still applies when that Hono server runs on its own.

`apps/web/.env`

```dotenv
# Copy DATABASE_URL, BETTER_AUTH_SECRET and BETTER_AUTH_URL from apps/server/.env. BETTER_AUTH_URL is
# also the site's public origin: canonical links, OpenGraph URLs, the feeds and the sitemap are built
# from it, so a domain move is an environment change rather than a code change.
BETTER_AUTH_URL=http://localhost:3000
# Copy the auth settings this deployment actually uses; the web app runs Better Auth in process.
ADMIN_EMAILS=
TURNSTILE_SECRET_KEY=
# Public half of the Turnstile pair. Set it whenever TURNSTILE_SECRET_KEY is set: it renders the
# login widget and the native captcha bridge. An empty key hides both while the server still
# requires a token.
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
EMAIL_FROM=
RESEND_API_KEY=
AUTH_SIGN_IN_MAX_ATTEMPTS=5
AUTH_SIGN_UP_MAX_ATTEMPTS=30
# Public host that serves R2 object keys (album covers, post images). Unset, a bare key has no
# public address, so the surface shows its empty state instead of an image.
NEXT_PUBLIC_MEDIA_BASE_URL=
```

`apps/server/.env`

```dotenv
DATABASE_URL=postgres://postgres:postgres@localhost:5432/hataraku
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=
# Password-reset mail. Both are optional; without them the reset endpoint reports that mail is
# not configured.
EMAIL_FROM=
RESEND_API_KEY=
NODE_ENV=development
PORT=3001
# Cloudflare Turnstile secret for the sign-up and sign-in forms. Leave it empty and no captcha
# is enforced (the e2e stack relies on that). The official test secret
# 1x0000000000000000000000000000000AA always passes and is what local runs use.
TURNSTILE_SECRET_KEY=
# Comma separated allowlist. Leave it empty and anyone may create an account; set it and the
# deployment accepts only those addresses.
ADMIN_EMAILS=
# Sign-ins allowed per client address per 15 minutes. Raise it only for an isolated test deployment.
AUTH_SIGN_IN_MAX_ATTEMPTS=5
# Sign-ups allowed per client address per hour. Raise it only for an isolated test deployment.
AUTH_SIGN_UP_MAX_ATTEMPTS=30
```

`apps/mobile/.env`

```dotenv
# The web app origin of a release build, not the standalone Hono server: it must serve /api/auth,
# /rpc and /turnstile. Turnstile binds to this allowlisted origin, so native sign-in loads its
# captcha from <origin>/turnstile. Release builds require HTTPS; a path, query, or credentials are
# rejected. Leave it empty in development: the app reaches the web app on the machine Metro runs
# on, at port 3000.
EXPO_PUBLIC_API_URL=
```

Sign-in and sign-up rate limits use `CF-Connecting-IP`, then `X-Forwarded-For`. Cloudflare writes
the first at its edge; Caddy rewrites the second to the edge's own address, so only Cloudflare sends
the visitor's address. Restrict the origin firewall to Cloudflare. A deployment behind another
proxy must make that proxy the only writer of a single-value `X-Forwarded-For`; otherwise visitors
share a bucket or can choose their own.

## Media uploads and R2 CORS

The browser uploads images straight to R2 with a presigned PUT, so the bucket's CORS policy is a
deployment prerequisite: without a PUT rule whose allowed origins include the site, the preflight
fails and the uploader only reports `Failed to fetch`. The policy lives outside the repository, so
`scripts/configure-r2-cors.ts` checks it and applies it declaratively.

The expected policy has two rules: a public `GET, HEAD` rule open to any origin (fonts and images are
loaded cross-origin), and a `PUT` rule limited to the origins in `R2_UPLOAD_ALLOWED_ORIGINS`. A
wildcard is rejected there on purpose: a leaked presigned URL must not be replayable from any site.

```sh
# read-only: exit 0 when the bucket matches, 1 when it needs repair, 2 on a configuration/API error
node scripts/configure-r2-cors.ts --check
# apply the expected policy and read it back; idempotent, writes only when it drifts
node scripts/configure-r2-cors.ts
```

It reads `CLOUDFLARE_API_TOKEN`, `R2_ACCOUNT_ID`, `R2_BUCKET` and `R2_UPLOAD_ALLOWED_ORIGINS` from
the environment (never printed), and takes the bucket name from `R2_BUCKET` with no default: a shared
env file may point at another project's bucket, so set it for this deployment. `R2_UPLOAD_ALLOWED_ORIGINS`
is a comma separated list such as `https://example.com,http://localhost:3000`; it is compared exactly,
so an origin added to the bucket but not to the variable fails the check rather than passing quietly.

## Task orchestration

Turborepo runs the workspace tasks. Each package owns its own script; the root only delegates, so
`turbo run build` builds the packages that have a build in dependency order and caches the output.

```sh
pnpm run build        # turbo run build — caches .next, dist and .velite
pnpm run typegen      # turbo run typegen
pnpm run test:e2e     # turbo run test:e2e — never cached, the suite starts its own stack
pnpm run build:mobile # expo export the iOS and Android bundles
pnpm run ready        # the gate: typegen, check, design, compat, knip, test, e2e, build, mobile export
```

A second `pnpm run build` with no source change replays from cache (`FULL TURBO`). `vp check`, `vp test`
and `knip` stay direct calls: each is one repo-wide invocation rather than a per-package task.

### Remote cache

Turborepo shares task results through a remote cache when `TURBO_TOKEN` and `TURBO_TEAM` are set;
with neither present every task runs locally, which is the default. To turn it on against Vercel:

```sh
pnpm exec turbo login        # opens the browser once
pnpm exec turbo link         # links this directory to the team's cache
```

Then add the two values as repository secrets so CI shares the same cache:

```sh
gh secret set TURBO_TOKEN --body "<token from turbo login>"
gh secret set TURBO_TEAM  --body "<team slug>"
```

`pnpm run dev` starts the web and API watchers through `turbo run dev`: the app on :3000 and the
API on :3001.

## Commands

```sh
vp run typegen    # route types for typedRoutes; dev does this automatically
vp check          # format, lint, type check
vp run knip       # unused files, exports, dependencies, and catalog entries
pnpm --filter @hataraku/mobile run doctor # Expo SDK and package alignment
vp run build:mobile # export the iOS and Android bundles with expo export
vp test           # unit and integration tests (Vitest)
vp run test:e2e   # end-to-end tests (TesterArmy e2e) in Chromium, against a real server and database
vp run ready      # typegen + check + design + compat + knip + test + test:e2e + production build + mobile export
```

The first `vp run test:e2e` needs a browser: `cd apps/web && vp exec e2e-web install chromium`.

TesterArmy e2e sends anonymous usage telemetry; set `E2E_TELEMETRY_DISABLED=1` to turn it off.

Turbo keeps local build archives in `.turbo/cache`. `pnpm run cache:prune` keeps the newest 5 GB and
drops entries older than 7 days; `pnpm run ready` and `pnpm run build` run it automatically.
Override `TURBO_CACHE_MAX_BYTES` or `TURBO_CACHE_MAX_AGE_DAYS` when needed.

## Database

Edit a table in `packages/db/src/schema/`, then:

```sh
vp run db:generate   # writes a migration to packages/db/src/migrations/
vp run db:migrate    # applies it
```

## Deployment

Production is a standalone Next.js build served from the VPS through Caddy. The
`.github/workflows/deploy-vps.yml` workflow is manual (`workflow_dispatch`): it builds and checks the
release, uploads and extracts it, calls the stable `/usr/local/bin/hataraku-deploy <sha>` launcher,
then smoke-tests the public endpoints. The launcher is installed once from
`scripts/hataraku-deploy`; it applies pending migrations as the `hataraku` service user before
switching `current`, and never executes release code as root. It accepts the switch only when
`/api/health` and the `/REVISION` marker both match the built SHA, and restores the previous release
if the new one fails to start (the first deploy has no previous release to restore). Changing the
launcher requires reinstalling it as root before the next deploy; the workflow rejects a launcher
without the `/REVISION` check, backup verification, release pruning, and the version-4 marker. The
upload step creates `apps/web/.next/cache/images` with group write before the launcher changes the
release group to `hataraku`. The
marker is public and discloses the deployed SHA, which the
repository and deploy logs already publish. Releases packaged before the migration runner or the
marker are switched with the available checks, so rollback keeps working. After a successful switch
the launcher keeps the current and previous releases plus the five newest, pruning older directories.
Before migrations it writes a gzip `pg_dump` to `/srv/hataraku/backups`, verifies it by restoring it
into a temporary database as the `hataraku` role, keeps the newest seven, and aborts the deploy if
the dump or restore fails. Verification fails closed when the PostgreSQL tools or the `postgres`
helper are unavailable. A preflight refuses to build unless a successful `CI` run exists for the same
commit. Between deploys, `.github/workflows/health.yml` runs the same restricted smoke every six
hours.

Repository secrets required by the workflow:

- `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS` (pinned host key)
- `SMOKE_SSH_KEY` (command-restricted key for the unprivileged `smoke` user)
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`

The public origin and media host in the workflow build environment (`BETTER_AUTH_URL`,
`NEXT_PUBLIC_MEDIA_BASE_URL`) are build inputs because Next pre-renders origin-bearing routes.
Runtime database, auth and mail settings live in the VPS service environment file. When a release
includes a database migration, the deploy script applies it before switching traffic.

## Security

- Page responses carry a per-request nonce CSP. Inline scripts require the nonce, `script-src` has no
  blanket `https:`, and Cloudflare is allowed only when Turnstile is configured.
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is a build input: the public key in the client bundle and the
  Cloudflare CSP allowance are decided when the web app is built. Set it at runtime only and the
  widget will not render.
- The public read API grants CORS only for `GET`, `HEAD` and preflight `OPTIONS`; auth, admin and
  write routes grant none. Public read responses carry no credentials.
- CI and `pnpm run ready` run `pnpm audit --audit-level low`; the lockfile is expected to stay free
  of known advisories.
- Report vulnerabilities privately using [SECURITY.md](./SECURITY.md).

## License

AGPL-3.0-or-later. The full text is in [LICENSE](./LICENSE).

In short: you may run, study, share and modify this software. If you modify it and let others use it
over a network, you must offer them the corresponding source. See the license for the exact terms.
