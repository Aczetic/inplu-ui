# Working on the Inplu web app: guide for coding agents

Read this, then `README.md`. The backend and its spec live in the `eval-backend` repository (`docs/ARCHITECTURE.md`; §7.2–§7.3 are the API this app calls, §10.5 the report).

## What this is

A Next.js 16 app with three parts:
- **Public:** the landing page (`/`) and the candidate start page (`/start?code=…`).
- **Recruiter dashboard:** `/dashboard/*`, with a sidebar.
- **Sign-in:** `/login`, currently a mock.

All data comes from `src/lib/api.ts`, backed today by the in-memory mock in `src/lib/mock/`.

## Get it running

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # must pass before you hand work back
npm run lint
```

## Rules that must not break

1. **One place for each rule.** Don't duplicate logic in a page:
   - product name and install commands: `src/lib/brand.ts`
   - scoring rubric: `src/lib/rubric.ts`, read by every page; change dimensions there
   - candidate stage and retry rule: `src/lib/stage.ts`
   - words for every API code (events, errors, secret rules, locations): `src/lib/wording.ts`
   - every data call: `src/lib/api.ts`
2. **Same shapes as the backend.** `src/lib/types.ts` mirrors the admin API. When the backend changes, change the types and the mock together. Wiring the real API means changing only `src/lib/api.ts` (through route handlers, so the admin key stays server-side).
3. **Recruiters never see prompts.** Show the analysis, scores, findings (masked previews only) and counts; never transcript text.
4. **Plain, human copy.** No AI-sounding phrasing, no hype words (seamless, unlock, empower, leverage, delve, cutting-edge), no emoji. Privacy claims must match what the backend actually does (spec §1, §9, §11).
5. **Theme tokens only.** Colours come from `globals.css` (neutral greys, plus `success`/`warning`/`danger`/`info` for meaning). Everything must work in light and dark, and at 390 px wide. Status is never shown by colour alone.
6. **Motion is decoration.** Use `motion/react` sparingly, keep it subtle, and respect reduced motion.

## Layout

```
src/app/(marketing)/      landing page and /start (candidate)
src/app/(app)/dashboard/  recruiter dashboard (sidebar layout, pages)
src/app/login/            sign-in (mock)
src/components/ui/        shadcn components (generated; change only through the shadcn CLI)
src/components/{marketing,dashboard,candidate}/  page components
src/lib/                  brand, types, rubric, stage, wording, api, mock/
legacy/                   the previous plain-HTML UI, kept for reference
```

## Known gaps

- **No real auth.** `/login` is a mock.
- **No real data.** The mock stands in until the backend is deployed and route handlers proxy the admin API.
- **Invite emails** (Brevo) aren't sent yet.
- **Plugin naming:** the plugin download URL and the `example-org` marketplace are placeholders, and the plugin itself is still named `interview-eval` in the `claude-plugins` repo; rename it to match `PLUGIN` in brand.ts before publishing.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
