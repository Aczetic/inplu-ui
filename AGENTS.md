# Working on the Inplu web app: guide for coding agents

Read this, then `README.md`. The backend and its spec live in the `eval-backend` repository (`docs/ARCHITECTURE.md`; §7.2–§7.3 are the API this app calls, §10.5 the report).

## What this is

A Next.js 16 app with three parts:
- **Public:** the landing page (`/`) and the candidates' downloads page (`/start?code=…`, then `/start/claude-code`).
- **Recruiter dashboard:** `/dashboard/*`, with a sidebar.
- **Sign-in:** `/login`: one shared password with live data, open with the mock.

All data comes from `src/lib/api.ts`: the in-memory mock in `src/lib/mock/` by default, or the real backend
(`src/lib/live/`, through the `/api/admin` route handler) when `NEXT_PUBLIC_DATA_SOURCE=live`. See README.md
and `.env.example` for the variables.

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
   - mock or live data: `src/lib/live/mode.ts`; sign-in and the session cookie: `src/lib/live/session.ts`
2. **Same shapes as the backend.** `src/lib/types.ts` mirrors the admin API. When the backend changes, change the types, the mock and `src/lib/live/api.ts` together. The admin key stays server-side: only `src/app/api/admin/[...path]/route.ts` reads it, and only the routes in its allowlist are forwarded.
3. **Recruiters never see prompts.** Show the analysis, scores, findings (masked previews only) and counts; never transcript text.
4. **Plain, human copy.** No AI-sounding phrasing, no hype words (seamless, unlock, empower, leverage, delve, cutting-edge), no emoji. Privacy claims must match what the backend actually does (spec §1, §9, §11).
5. **Theme tokens only.** Colours come from `globals.css` (neutral greys, plus `success`/`warning`/`danger`/`info` for meaning). Everything must work in light and dark, and at 390 px wide. Status is never shown by colour alone.
6. **Motion is decoration.** Use `motion/react` sparingly, keep it subtle, and respect reduced motion.

## Layout

```
src/app/(marketing)/      landing page and /start (candidate)
src/app/(app)/dashboard/  recruiter dashboard (sidebar layout, pages)
src/app/login/            sign-in (shared password with live data)
src/app/api/              route handlers: session (sign-in/out), admin (proxy to the backend)
src/proxy.ts              with live data, requires a session for /dashboard and /api/admin
src/components/ui/        shadcn components (generated; change only through the shadcn CLI)
src/components/{marketing,dashboard,candidate,campaigns}/  page components
src/lib/                  brand, types, rubric, stage, wording, api, mock/, live/
legacy/                   the previous plain-HTML UI, kept for reference
```

## Known gaps

- **Auth is one shared password.** With live data, `/login` checks `DASHBOARD_PASSWORD` and sets a signed cookie; there are no per-recruiter accounts, no sign-in rate limit, and the sidebar's account name is a placeholder. Per-recruiter accounts come later. With the mock, there is no sign-in at all.
- **Mock is the default.** Live data needs the env vars in `.env.example`; production switches once the backend is deployed.
- **No resend.** The backend has no resend-invite endpoint, so "Resend invite" says it isn't available with live data.
- **Old reports.** The backend scores rubric v2 (the same nine ids as `src/lib/rubric.ts`). Reports made before that hold v1 scores, which show as "not scored".
- **Campaigns are mock only.** A campaign is one opening with its own link and chosen rubric dimensions (`Campaign` in `src/lib/types.ts`). The backend adds them later with the same shape; until then the live API answers 501, and `/start` doesn't read the campaign link's `?c=` yet.
- **Invite emails** (Brevo) aren't sent yet.
- **Plugin download** comes from the backend (`NEXT_PUBLIC_API_URL` + `/downloads/inplu-plugin.zip`); the plugin's source lives in the backend repo (`plugin/`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
