# Toaru Image Generator

A Toaru-style image generator built with TanStack Start on Vite and deployed to Cloudflare Workers. UI copy is managed with Paraglide JS, and styling uses Tailwind CSS v4.

## Stack

- TanStack Start + TanStack Router
- Vite 8 + `@cloudflare/vite-plugin`
- Cloudflare Workers + Workers static assets
- Paraglide JS (`en`, `zh`, `ja`, `fr`)
- Tailwind CSS v4
- React 19
- TypeScript strict mode + ESLint 9 flat config

## Requirements

- Node.js 24 LTS
- pnpm 9.15.9 (pinned in `packageManager`)

Node 24 LTS is the supported runtime for contributors. Vite 8 accepts Node `^20.19.0 || >=22.12.0`, but the locked Wrangler and TanStack Start versions require Node `>=22.12.0`, and Vitest supports the current LTS lines. Use Node 24 LTS to match CI and production tooling.

## Setup

```bash
pnpm install
```

## Local development

```bash
pnpm dev
```

The Cloudflare Vite plugin runs the app with a local Workers runtime, so SSR, routing, and static assets behave like the production deployment while developing.

## Checks

These commands work from a fresh clone after `pnpm install`:

```bash
pnpm typecheck   # recompiles Paraglide, then runs tsc --noEmit
pnpm lint        # recompiles Paraglide, then runs ESLint
pnpm test
```

`src/routeTree.gen.ts` is committed so typechecking works before the first build. `src/paraglide` is generated and ignored by git; `typecheck`, `lint`, and the Vite plugins regenerate it. The standalone `pnpm lint` command therefore works from a clean install without a previously generated `src/paraglide`.

## Production build and local preview

```bash
pnpm build
pnpm preview
```

`pnpm preview` serves the production build through the local Workers runtime. Run `pnpm build` first; the preview command does not build automatically.

## Deploy

Authenticate Wrangler once, then deploy:

```bash
pnpm exec wrangler login
pnpm run deploy
```

`deploy` runs `pnpm build && wrangler deploy`. The Cloudflare Vite plugin writes `.wrangler/deploy/config.json` and a generated Worker config under `dist/server`, so do not pass `--config wrangler.jsonc` to Wrangler. Passing it bypasses the built server entry and the deployment fails.

Validate the generated deployment configuration without publishing:

```bash
pnpm build
pnpm exec wrangler deploy --dry-run
```

## Locale routing

Locale precedence is:

1. Explicit URL prefix (`/en`, `/zh`, `/ja`, `/fr`)
2. `NEXT_LOCALE` cookie
3. `Accept-Language`
4. `en` (base locale)

Behavior:

- `/` negotiates from the cookie, then `Accept-Language`, then `en`, and redirects with `307` to the localized URL. The query string is preserved.
- `/en` is an explicit English URL. It stays English even when `NEXT_LOCALE` or `Accept-Language` points at another locale.
- `/zh`, `/ja`, and `/fr` take precedence over cookies and `Accept-Language`.
- Trailing slashes are canonicalized away (`/fr/` redirects to `/fr`).
- Language switching uses Paraglide's `setLocale()`, preserves the current query string, and stores the selection in `NEXT_LOCALE`. The cookie name matches the previous Next.js implementation so existing visitors keep their preference.

`src/server.ts` connects `paraglideMiddleware` to the TanStack Start server entry. TanStack Router owns URL localization through its `rewrite` options, so the middleware receives the original `Request` to avoid redirect loops.

## Generator state and sharing

All generator parameters live in the URL search string instead of React Hook Form state:

- `validateSearch` uses Zod and falls back to defaults for missing or invalid values.
- The router parses and serializes the query with raw `URLSearchParams`; text stays text, so `""`, `"001"`, `"true"`, and Unicode survive a share round-trip.
- Values equal to their defaults are omitted, which keeps the shared URL short. Explicitly empty text is kept as `?toaru=`.
- Editing replaces the current history entry, while refresh, back, and forward restore state from the URL.
- Text inputs keep an IME-friendly draft. The draft is flushed before sharing or switching language, and reset cancels any pending text commit.

The action row keeps download and new-tab export, and adds:

- Copy share link, which includes the latest text draft.
- Copy PNG image, which works even when the format selector is set to SVG. The PNG promise is handed to `ClipboardItem` during the click gesture and exposed to the clipboard API as `image/png`.
- One-click reset, which cancels pending drafts and removes the query string.

Clipboard access requires a secure context (`https` or `localhost`). Browsers that do not support image clipboard writes show a translated failure message instead of silently failing.

## Paraglide configuration

`project.inlang/paraglide.config.js` is the single source of truth. The Vite plugin (`pnpm dev`, `pnpm build`) and the CLI (`pnpm paraglide`, `pnpm typecheck`, `pnpm lint`) both load it.

- Output: `src/paraglide` (ignored by git)
- Output structure: `message-modules`
- Cookie: `NEXT_LOCALE`
- Strategy: `url` → `cookie` → `preferredLanguage` → `baseLocale`
- URL patterns: every locale uses a prefix

A clean `pnpm typecheck` or `pnpm lint` compiles Paraglide with the CLI first. `vite build` compiles through the Vite plugin. The locale configuration (cookie name, strategy, URL patterns, trailing-slash policy) is identical in both paths; only the bundler-specific `isServer` and `isDevelopment` expressions differ.

## Static assets and caching

Files in `public/` are served as Workers static assets.

- `public/_headers` gives the unchanged font paths revalidatable caching:
  - `/NotoSerifJP-Bold.otf`
  - `/NotoSansJP-SemiBold.ttf`
  - `Cache-Control: public, max-age=86400, stale-while-revalidate=604800`
- Hashed `/assets/*` files use Cloudflare's default revalidation behavior.
- `wrangler.jsonc` sets `assets.html_handling: "none"` so `googlebe5c571bd9e149ee.html` and other static HTML files are served at their exact paths instead of being redirected to extensionless URLs.
- `favicon.svg`, `favicon.png`, and `og.png` are served from `public/` as before.

## Cloudflare deployment target

This repository builds a Cloudflare Worker from `wrangler.jsonc` and `src/server.ts`; it does not build a Cloudflare Pages project. The existing Cloudflare Pages project is an external GitHub integration that uses the legacy `next-on-pages` build. It is not configured by this repository and currently fails with `NEXT_NO_VERSION` because the Next.js build output is no longer produced. Do not use that Pages project for this branch; retire or reconfigure it separately.

For a Cloudflare Workers build, use the repository root and these commands:

- Install command: `pnpm install --frozen-lockfile`
- Build command: `pnpm build`
- Deploy command: `pnpm exec wrangler deploy`

Do not pass `--config wrangler.jsonc` to Wrangler; the Cloudflare Vite plugin generates the deployment config. The same build is used for local CLI deployment via `pnpm run deploy`.

## Scope

This branch covers the framework migration, locale routing, URL-backed generator state, sharing, reset, clipboard image copy, and the existing download/new-tab export behavior. No repository or Cloudflare settings are changed by this branch.
