# Toaru Image Generator

Create a Toaru-style title in horizontal or vertical Japanese lettering. Choose a preset or custom gradient, then download the result as an outlined SVG or a PNG at the selected scale. Open the generator at [lv0.dev](https://lv0.dev) or [toaru.lv0.dev](https://toaru.lv0.dev).

**Copy share link** saves the current text, colors and layout in the URL. **Reset** restores the defaults. **Copy PNG** copies a bitmap even when SVG is selected for download. Clipboard support requires HTTPS or localhost and a browser that supports image writes.

## Local development

Use Node.js 24 LTS and pnpm 9.15.9. TanStack Start serves the React app through Vite and the local Cloudflare Workers runtime.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Run the project checks, then build and preview the app locally.

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm preview
```

## UI components

The shadcn/ui components live in `src/components/ui/`. The registry style, import aliases and Tailwind v4 stylesheet are configured in `components.json`. To refresh one component from the official registry, run the following from the repository root and review the generated diff.

```sh
pnpm dlx shadcn@latest add button --overwrite
```

## Languages and shared URLs

English, Chinese, Japanese and French have explicit paths at `/en`, `/zh`, `/ja` and `/fr`. At `/`, the server checks the `NEXT_LOCALE` cookie, then the browser's preferred language, and falls back to English. The redirect and language selector preserve the query string.

TanStack Router validates generator settings with Zod. Shared URLs omit defaults and preserve literal text, including empty strings and leading zeros. Edits replace the current history entry. Sharing or switching languages includes the latest text, including an in-progress IME draft.

Edit translations in `messages/`. The Paraglide CLI and Vite plugin both use `project.inlang/paraglide.config.js` to generate `src/paraglide/`. Development, builds, type checking and linting run generation automatically.
