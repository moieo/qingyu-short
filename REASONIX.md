# 晴雨短网址 (qingyu-short)

## Stack

- **Next.js 16.2.6** — App Router (no Pages Router detected)
- **React 19.2.4**
- **TypeScript 5.x** — strict mode, ESNext modules, `bundler` module resolution
- **Tailwind CSS v4** — PostCSS plugin `@tailwindcss/postcss`
- **ESLint 9** — `eslint-config-next` with `core-web-vitals` + TypeScript presets
- **Bun** — lockfile is `bun.lock`

## Layout

| Path | Contents |
|------|----------|
| `app/` | Next.js App Router routes (`layout.tsx`, `page.tsx`, `globals.css`) |
| `public/` | Static assets (SVG icons, favicon) |
| Root | Config files: `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs` |

## Commands

| Command | Script |
|---------|--------|
| `npm run dev` | `next dev` |
| `npm run build` | `next build` |
| `npm run start` | `next start` |
| `npm run lint` | `eslint` |

## Conventions

- **Path alias**: `@/*` maps to project root (`tsconfig.json` paths)
- **Strict TypeScript**: `strict: true`, `noEmit: true` (bundler handles compilation)
- **No test runner** configured — no `*.test.*` or `*.spec.*` files found
- The project was bootstrapped with `create-next-app` (stock template, minimal customization)

## Watch out for

- **Next.js 16 has breaking changes.** Read `node_modules/next/dist/docs/` before writing code — APIs, conventions, and file structure may differ from your training data.
- **Generated dirs** (`.next/`, `out/`, `build/`) are gitignored — don't edit their contents.
