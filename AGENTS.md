# Working on the Inplu web app: guide for coding agents

Read this, then `README.md`. The backend and its spec live in the `eval-backend` repository (`docs/ARCHITECTURE.md`; §7.2–§7.3 are the API this app calls, §10.5 the report).

## What this is

A Next.js 16 app with three parts:
- **Public:** the landing page (`/`), the candidates' downloads page (`/start?code=…`, then `/start/claude-code`), a campaign's embed link (`/start?c=<campaign id>`: enter your name and email, get your invite code by email) and their status page (`/status?code=…`: submitted or not, in review, decided).
- **Recruiter dashboard:** `/dashboard/*`, with a sidebar.
- **Sign-in:** `/login` and `/signup`: recruiter accounts with a code sent by email (live data), open with the mock; `/share/accept?token=…` for campaigns shared by email.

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
   - scoring rubric: `src/lib/rubric.ts`, read by every page; change dimensions there (the backend's `src/analysis/rubric.ts` mirrors it, and a backend test compares them)
   - the account's rubric library and a campaign's rubric (text rules, weights, 3 to 20 per campaign, at most 50 of the account's own dimensions): `src/lib/dimensions.ts`
   - candidate stage and retry rule: `src/lib/stage.ts`
   - whether a campaign takes new candidates (status, end date, candidate limit): `src/lib/campaign.ts`
   - words for every API code (events, errors, secret rules, locations): `src/lib/wording.ts`
   - every data call: `src/lib/api.ts`
   - mock or live data: `src/lib/live/mode.ts`; the session cookie: `src/lib/live/session.ts`; sign-in calls, code rules and the `?next=` check: `src/lib/auth.ts`
2. **Same shapes as the backend.** `src/lib/types.ts` mirrors the admin API. When the backend changes, change the types, the mock and `src/lib/live/api.ts` together. The admin key stays server-side: only `src/lib/live/backend.ts` reads it (for the route handlers in `src/app/api/`), and the admin route forwards only the routes in its allowlist, with the session's account id as `X-User-Id`. Every route handler first calls `rejectForeignRequest` (same-origin only; JSON for anything but GET), so the app's own POST and DELETE calls must send `Content-Type: application/json`; the visitor's IP goes to the backend as `X-Client-Ip` (from `X-Forwarded-For`), never a header the browser sent.
3. **Recruiters never see prompts.** Show the analysis, scores, findings (masked previews only) and counts; never transcript text.
4. **Plain, human copy.** No AI-sounding phrasing, no hype words (seamless, unlock, empower, leverage, delve, cutting-edge), no emoji. Privacy claims must match what the backend actually does (spec §1, §9, §11).
5. **Theme tokens only.** Colours come from `globals.css` (neutral greys, plus `success`/`warning`/`danger`/`info` for meaning). Everything must work in light and dark, and at 390 px wide. Status is never shown by colour alone.
6. **Motion is decoration.** Use `motion/react` sparingly, keep it subtle, and respect reduced motion.

## Layout

```
src/app/(marketing)/      landing page and /start (candidate)
src/app/(app)/dashboard/  recruiter dashboard (sidebar layout, pages)
src/app/login/, signup/   sign-in and sign-up (email, then the emailed code)
src/app/share/accept/     a campaign shared by email: accept it, or sign in first
src/app/api/              route handlers: auth (signup, code, verify), session (sign-out), admin (proxy to the backend), status (the candidate's public status), campaign and apply (the embed link), invite and invite/name (the downloads page asks the candidate's name)
src/proxy.ts              with live data, requires a session for /dashboard and /api/admin
src/components/ui/        shadcn components (generated; change only through the shadcn CLI)
src/components/{marketing,dashboard,candidate,campaigns,auth}/  page components
src/lib/                  brand, types, rubric, stage, wording, api, mock/, live/
legacy/                   the previous plain-HTML UI, kept for reference
```

## Known gaps

- **Accounts follow eval-backend `docs/ACCOUNTS.md`.** With live data, `/login` and `/signup` ask the backend to email a 6-digit code; `/api/auth/verify` sets a signed cookie with the account id and email (7 days). The backend owns the code rules (10 minutes, resend after 2, 5 tries) and rate limits. Sessions can't be revoked one by one: changing `SESSION_SECRET` signs everyone out. With the mock, there is no sign-in: the forms accept any code, and every call acts for a demo account.
- **Every live invite is in a campaign.** With live data an account sees only the invites inside its campaigns, so the Invites page requires an open campaign (the mock also offers "No campaign"). A 401 from the backend (unknown or unverified account) clears the session cookie and sends the page to `/login`.
- **Mock is the default.** Live data needs the env vars in `.env.example`; production switches once the backend is deployed.
- **Invite emails** (eval-backend `docs/ACCOUNTS.md`, "Candidate invite emails and the careers-page link"): the backend emails each new invite its code; the Invites page says "sent" only for invites the answer marks `emailed`. **Resend invite** (Invites table and candidate page) calls `POST /admin/invites/:id/resend`; it is disabled with a countdown until 2 minutes after `lastEmailedAt`.
- **Old reports.** The backend scores rubric v2 (the same nine ids as `src/lib/rubric.ts`). Reports made before that hold v1 scores, which show as "not scored".
- **Campaign links.** A campaign is one opening with its own link and chosen rubric dimensions (`Campaign` in `src/lib/types.ts`). `/start?c=<id>` shows the campaign's company, role and text (`/api/campaign`, from our data, never the URL) and a name and email form (`/api/apply`, both required); the backend emails the invite code with a link to `/start/claude-code?code=…`. `/start` without `?c=` is the plain tool picker. The picker carries `?c=` to `/start/claude-code?c=…`, which without a code offers the same email form (`src/components/marketing/apply-form.tsx`) instead of the code field; without `?c=` it explains where codes come from. Both keep an "I have a code" link. The apply answer says `alreadyInvited` (the same code is re-sent, toast) or `alreadyUsed` (nothing sent; points to the status page). Decision emails are sent by the backend too.
- **Candidate names** (eval-backend `docs/ACCOUNTS.md`, "Round 2, phase 1"): `/start/claude-code?code=…` looks up the invite (`/api/invite`, passing on only role, candidateName, status, company and candidateText) and, when an open invite has no name, asks "Your name" (`/api/invite/name`) before the install steps. The campaign's message for candidates shows at the top of `/start/claude-code` ("From {company}", the role and the text): from the invite lookup with `?code=` (so candidates from the invite email see it), else from `/api/campaign` with `?c=`. The Invites form takes `Name <email>` or a bare email per line and sends `candidateName`; `displayName()` (`src/components/dashboard/status.tsx`) prefers the name. Name rules: `checkPersonName` in `src/lib/account.ts`.
- **Team roles** (same section): a campaign's `access` is owner, admin, editor or viewer. `src/lib/account.ts` (`canEditCampaign`, `canAdminCampaign`, `canEditInvite`) decides which controls show: invite, resend, revoke, retry and decide need editor or above; expire/reopen, the end date and limit and "Invite team members" need admin or above. **Delete candidate** and **Delete campaign** need owner or admin (an admin has the same control as the account that created the campaign: `canDeleteInvite`, `canDeleteCampaign`). Delete candidate (`DELETE /admin/invites/:id`) is on the candidate page and in the candidates table's row menu; Delete campaign (`DELETE /admin/campaigns/:id`) is on the campaign page. These, removing a dimension from a campaign, deleting one from the rubric library and resetting a built-in are the only DELETEs the admin route forwards (sent upstream without a body); the two delete dialogs (`src/components/dashboard/delete-dialogs.tsx`) ask for the candidate's name or email, or the campaign's name, to be typed first. A closed campaign is shown as **Expired**; the API keeps `open | closed`.
- **End date and candidate limit** (eval-backend `docs/ACCOUNTS.md`, "Round 2, phase 2"): a campaign takes new candidates only while it is open, before its `expiresAt` and below its `maxCandidates` (invites except revoked); `closedReason()` in `src/lib/campaign.ts` says why not (`closed | expired | full`), shown as the badges Expired, Ended and Full. The New campaign form and the campaign page (owners and admins: Edit, `PATCH /admin/campaigns/:id`) use the same two choices each (`src/components/campaigns/limits-fields.tsx`); an end date is the end of the chosen day in the person's time zone. The careers page and the downloads page word the lookup's or the apply 409's `reason` with `CANDIDATE_CLOSED_TEXT` (`src/lib/wording.ts`); the Invites picker lists only campaigns that take candidates and says why the others are missing when none do.
- **Rubric library and rubric per campaign** (eval-backend `docs/ACCOUNTS.md`, "Rubric library per account", which replaces the free-form part of "Round 2, phase 3"): dimensions are written in one place, the **Rubric page** (`src/components/dashboard/rubric-view.tsx`). It shows the ten built-ins (with their 1/3/5 cards from `src/components/dashboard/anchor-cards.tsx`; each account can edit their text with the same form, anchors required, `PATCH /admin/rubric/builtin/:key`, and an edited one shows an "Edited" badge and Reset to default, `DELETE` after a confirmation; eval-backend `docs/ACCOUNTS.md` "Editing built-in dimensions") and then **Your dimensions** from `GET /admin/rubric` (`LibraryDimension` in `src/lib/types.ts`), with Add and Edit (`src/components/campaigns/dimension-form.tsx`: `POST /admin/rubric/dimensions`, `PATCH /admin/rubric/dimensions/:id`; at most 50) and Delete after a confirmation (`DELETE`). The library holds no weights: `defaultWeight` is the rubric's for built-ins and 1 for the account's own. There is no rubric version label on the page. Campaigns copy what they pick, so library changes apply only to campaigns created or added to afterwards, and the page says so. The **New campaign form** lists the whole library (built-ins by category, then the account's own) with a checkbox each and, once picked, a weight (0.5–3, `src/components/campaigns/weight-select.tsx`) prefilled with `defaultWeight`; it sends `dimensions: [{ key, weight }]` (3–20, `checkPicks`). Its link to the Rubric page opens a new tab so the form isn't lost, and the list reloads when the window gets focus back. The **campaign page's Rubric panel** (`src/components/campaigns/rubric-editor.tsx`) lists the campaign's own copy (`GET /admin/campaigns/:id/dimensions`, `CampaignDimension`); owners and admins change a weight (`PATCH …/dimensions/:dimId { weight }`, saved on choosing), remove one (`DELETE`, never below 3: the backend's 409 message is shown) and **Add from library** (`src/components/campaigns/add-from-library.tsx`: the library minus the campaign's keys, `POST …/dimensions { key, weight }`; at most 20). No text is edited there; editors and viewers see it read-only. **Enhance with AI** (in the dimension form) sends the draft's title and description to `POST /admin/rubric/enhance` and shows the answer beside the form ("Use suggestion" fills the fields, "Keep mine" puts it away; 429/502/503 are worded in `src/lib/wording.ts`); the mock answers with a fixed template and says so. The mock keeps the library in memory (`LIBRARY` in `src/lib/mock/data.ts`, seeded with one dimension). A campaign's rubric can change at any time: every report keeps a snapshot (`report.rubric`, which in newer reports also holds each dimension's `measures` and `anchors`, shown on the report page before falling back to `src/lib/rubric.ts`), and every overall score (report page, candidate list, campaign ranking, overview) is `reportOverall()` in `src/lib/rubric.ts` over that snapshot, or the built-in weights over the campaign's built-in dimensions for older reports.
- **Ask AI** (eval-backend `docs/ACCOUNTS.md`, "Round 2, phase 4"): above the campaign page's ranking and above the Candidates table when it shows one campaign (`src/components/dashboard/ask-ai.tsx`). The request ("Show candidates who…", 3–500 characters; rules in `src/lib/ai-filter.ts`) goes to `POST /admin/campaigns/:id/ai-filter` (any member; up to ~45 s, so the admin route waits up to 60 s for the AI routes and sets `maxDuration`); the list then shows only the loaded rows the answer names, in its order, each with its reason, plus the answer's `note`; ids not in the loaded data are skipped. 429/502/503 show the backend's own message. The mock answers with a keyword match on the scores and says it's a demo.
- **Score remarks and the report chat** (eval-backend `docs/ACCOUNTS.md`, "Score remarks and the report chat"): each score shows `evaluation.remarks[key]` (what the candidate did) above the rubric's level line; older reports have none. At the end of a finished report, **Ask about this candidate** (`src/components/candidate/report-chat.tsx`, rules in `src/lib/report-chat.ts`) is a chat any member can use: `GET`/`POST`/`DELETE /admin/invites/:id/chat` (each account has its own thread; 1–1000 characters; the POST waits up to 60 s like the AI filter). The question shows at once and is taken back, with the text restored, on an error; 429/502/503 show the backend's message. "New chat" clears the thread after a confirmation. Answers are plain text with line breaks kept, never HTML or markdown. The mock gives a fixed reply that says it's a demo.
- **Settings** (`/dashboard/settings`) saves to `PATCH /admin/me`; its rules are in `src/lib/account.ts`. Team access is per campaign ("Invite team members" on its page), and there is no notifications section. No demo content outside `src/lib/mock/`: a section the API doesn't back isn't shown.
- **Decisions** (eval-backend `docs/ACCOUNTS.md`, "Candidate decisions"): Move forward / Not selected on a submitted candidate's page; final, and emailed to the candidate when there's an address.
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
