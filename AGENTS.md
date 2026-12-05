# Working on eval-ui: guide for coding agents

Read this first, then `README.md` (every file, the mock API, the demo data).
The backend and its spec live in the `eval-backend` repository: `docs/ARCHITECTURE.md` (§15a describes this UI, §7.2–§7.3 the API it calls, §10.5 the report).

## What this is

Two audiences, kept apart:
- **Public (candidates):** `index.html`. What the plugin does, how to install it, the privacy promises.
- **Team (hiring team):**
  - `candidates.html`: the list, new invite, revoke
  - `candidate.html?id=…`: timeline, report, confidential data, files outside the project, sessions
  - `activity.html`: live feed

All data comes from the mock `api` object in `assets/api.js`, whose shapes match the backend admin API exactly.

## Get it running

There is nothing to install or build. Open `index.html` or `candidates.html` in a browser (from disk is fine).

## Rules that must not break

1. **Works from `file://`.** Classic `<script src>` tags only: no ES modules, no `fetch()` of local files, no build step, no CDN scripts. All paths are relative.
2. **One place for each rule.** Don't duplicate logic in a page:
   - stage: `inviteStage()` in `assets/common.js`
   - wording of events and findings: `describeEvent()`, `REJECT_REASONS`, `RULE_NAMES`, `LOCATIONS` in `assets/common.js`
   - product name: `PRODUCT_NAME` in `assets/common.js`
   - every data call: the `api` object in `assets/api.js`
3. **Same shapes as the backend.** When the backend API changes (spec §7.2/§7.3), change `assets/api.js` and its mock data to match, nothing else. When wiring the real API, only `assets/api.js` changes (see README, "Switching to the real API").
4. **Client-ready.** These pages are shown to clients:
   - no developer text ("mock", "demo", "v0", spec section numbers, URLs like `api.example.com`)
   - no AI-sounding copy, no emoji
   - plain, specific product language
5. **Privacy in the UI too.** Never show full secrets or invite codes where they aren't needed:
   - findings show only the masked preview (`sk_****KEY`)
   - the activity feed has no codes
6. **Accessible:**
   - labels on inputs, visible focus, keyboard-usable dialogs
   - status shown with text, never colour alone
   - dark mode via `prefers-color-scheme`
7. **Escape before `innerHTML`.** Use `esc()` from `assets/common.js` for any value that came from data.

## Verify a change

```bash
node --check assets/api.js && node --check assets/common.js
```

Then open each page you touched at a desktop width and at phone width (about 390 px). For a candidate change, click from `candidates.html` into `candidate.html` and back.

**Design checks (optional).** The `design-taste-frontend` skill is installed in `.claude/skills/`. Its local checks may be used:
- `scripts/shoot.mjs` for screenshots
- `consistency.mjs`, `copy-lint.mjs`, `gate.mjs`, `perf.mjs`

Don't run `photos.mjs` or `icons.mjs`: they download from the internet, and these pages use no external images. Working files go in `.taste-skill/`, which is ignored by git.

## Known gaps

- **Authentication.** The admin API takes an `X-Admin-Key` header, which must never be shipped to a browser. Before the UI talks to the real backend, the team needs a login (or a small server-side proxy that adds the key).
- **Report endpoints** (`GET /admin/reports/:inviteId`, retry) are being built in backend milestone 5. The mock already has their shape.
