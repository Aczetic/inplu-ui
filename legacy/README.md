# eval-ui

The web UI for Interview Eval: a **team console** for the hiring team, plus a **public page** for candidates.
Plain HTML, CSS and JavaScript. No framework, no build step, no dependencies.

The backend lives in the eval-backend repository. Its design document is `docs/ARCHITECTURE.md` in the
eval-backend repository (referred to below as ARCHITECTURE.md); the UI is described in its §15a.

## Run it

Open a page in a browser. That's all.

- Candidate page: open `index.html`
- Team console: open `candidates.html`

The pages work straight from disk (`file://`) and from any static server. Every script is a classic
`<script src>` tag, because ES modules and `fetch()` of local files don't work on `file://`. Keep it that way.
All paths are relative, so the folder works wherever the repository is cloned.

## Files

| File | What it is |
|---|---|
| `index.html` | **Public.** What the plugin does, what happens to a candidate's sessions, the install commands with copy buttons. Candidates accept the terms inside Claude Code, so there is no terms page. |
| `candidates.html` | **Team.** Every candidate with a six-step progress bar (Invited → Opened plugin → Accepted terms → Shared N sessions → Submitted → Report ready), last activity, search, stage filter, a **New invite** dialog (code + ready-to-send message) and **Revoke**. A row opens the candidate. |
| `candidate.html?id=<id>` | **Team.** One candidate: header with stage and actions (copy invite message, revoke), the progress timeline (failures in red, in words), then tabs: Report, Confidential data, Files outside the project, Sessions. Add `#confidential`, `#files` or `#sessions` to open a tab. An unknown id shows "No candidate with this id". |
| `activity.html` | **Team.** Live feed across all candidates, newest first. "Load older" pages back; every 15 seconds new events are added at the top. |
| `assets/styles.css` | The one design system: colour tokens (light and dark via `prefers-color-scheme`), type scale, spacing scale, layout grid, components, page sections, responsive rules. |
| `assets/common.js` | Shared helpers, loaded first on every page: the product name, dates and relative times, **the stage rule** (`inviteStage()`), event and finding wording, badges, the invite message, copy buttons, the revoke dialog, the phone menu. |
| `assets/api.js` | The `api` object (every backend call) and the mock data behind it. Loaded on the team pages only. |
| `.gitignore` | Ignores `.taste-skill/` (design-check output and screenshots), `shots/`, `.DS_Store`, `node_modules/`. |

Each page has its own inline script at the bottom, split into numbered sections with comment headers.

### One place for each rule

- **Product name:** `PRODUCT_NAME` in `assets/common.js`. Elements marked `data-product-name` and page titles take it from there.
- **Stage:** `inviteStage()` in `assets/common.js`. First match wins: revoked, expired (not completed), report done, report failed, report queued or running, completed, sessions > 0, accepted, opened, otherwise invited.
- **Wording for events, errors and findings:** `describeEvent()`, `REJECT_REASONS`, `ERROR_CLASSES` (`errorWords()`), `RULE_NAMES`, `LOCATIONS` and `TOOL_WORDS` in `assets/common.js`.
- **When a report may be retried:** `canRetryReport()` in `assets/common.js` (failed, or queued/running for over 20 minutes), the same rule the backend applies.
- **Install commands:** `INSTALL_COMMANDS` in `assets/common.js` (used in the invite message) and the four commands in `index.html`. Both use the placeholder organisation `example-org`.

## Data: the mock API

All data comes from the `api` object at the bottom of `assets/api.js`. Every function returns a Promise with the same shape as the backend admin API (ARCHITECTURE.md §7.2, §7.3, Report in §10.5):

| Function | Backend endpoint | Returns |
|---|---|---|
| `api.listInvites()` | `GET /admin/invites` | `[{ id, code, candidateEmail, role, status, createdAt, expiresAt, completedAt, revokedAt, openedAt, acceptedAt, sessions, lastActivityAt, report: { status, secretHygiene?, isolation? } \| null }]`, newest first |
| `api.getInvite(id)` | `GET /admin/invites/:id` | the invite plus `consents: [{ termsVersion, acceptedAt, pluginVersion, ip }]`, `sessions: [{ sessionId, projectCwd, receivedAt, uploadCount, prompts, subagents, findings, pathFlags }]`, `report: { status } \| null` |
| `api.listInviteEvents(id)` | `GET /admin/invites/:id/events` | `[{ id, at, kind, detail }]`, oldest first |
| `api.listEvents({ limit, beforeId })` | `GET /admin/events?limit=&beforeId=` | `[{ id, at, kind, detail, invite: { id, candidateEmail, role } }]`, newest first |
| `api.createInvite({ candidateEmail, role })` | `POST /admin/invites` | `{ id, code, expiresAt }` |
| `api.revokeInvite(id)` | `POST /admin/invites/:id/revoke` | `{ ok: true, status: 'revoked', revokedAt }`; 409 for a completed invite |
| `api.getReport(inviteId)` | `GET /admin/reports/:inviteId` | `{ status, report, error, model, rubricVersion, updatedAt }`; `error` is an error class such as `llm_rate_limited`, never a message; 404 before the candidate submits |
| `api.retryReport(inviteId)` | `POST /admin/reports/:inviteId/retry` | `{ ok: true, status: 'queued' }` for a failed report, or one stuck in queued or running for over 20 minutes; 409 otherwise |

Errors are thrown as `Error` objects with a `status` field (the HTTP status), so pages can tell a 404 from anything else.

About the mock:
- Times are relative to when the page was opened, so "5 min ago" always reads right.
- Changes (a new invite, a revoke) last until the page is reloaded. Each page loads its own copy.
- Section 5 of `api.js` fakes activity for demos: on every second feed refresh (every 30 seconds) one candidate takes their next step, up to five steps. Delete it when the real API is wired.

## Switching to the real API

Only `assets/api.js` changes:

1. Set `API_BASE` to the backend URL.
2. Replace each function body in the `api` object with a `fetch()` to its endpoint (table above). Throw an `Error` with `.status` on a non-2xx response.
3. Delete the mock data (sections 1 to 3 and 5).

The pages call nothing else, so they need no changes. **Before doing this, settle authentication** (see known gaps): the admin API takes an `X-Admin-Key` header, which must not be shipped to a browser.

## Demo

Open `candidates.html`. The candidates cover every stage (a submitted invite always has a report, so "Submitted" alone does not occur):

| Candidate | Stage | Worth showing |
|---|---|---|
| henrik.dahl@example.com | Invited | Nothing has happened yet; good one to revoke live |
| omar.haddad@example.com | Opened plugin | Accepts the terms on the Activity page about 30 seconds in |
| jun.park@example.com | Accepted terms | Timeline: "Session too large to share" in red |
| riley.chen@example.com | Shared 2 sessions | Timeline: "Session couldn't be cleaned safely, so it wasn't stored" in red |
| noah.garcia@example.com | Analysing | Stuck: queued for hours, so **Retry the evaluation** is offered |
| ellen.cho@example.com | Analysing | Report queued a few minutes ago |
| dev.mehta@example.com | Analysing | Report running |
| ava.patel@example.com | Analysis failed | The reason in plain words, **Retry the evaluation** (the timeline then shows "Evaluation restarted"); one session replaced once |
| alex@example.com | Report ready | Red / violated: secrets typed in a prompt and sent in a command, a file read in another project. The richest report: `candidate.html?id=9f3c2b1e-5a7d-4c8e-b2f1-6d0a4e8c7b13` |
| sam.whitfield@example.com | Report ready | Green / respected (strong candidate) |
| mei.tan@example.com | Report ready | Amber: a secret read from a file, repeated by the agent, and one in session metadata |
| jordan.lee@example.com | Report ready | Green / violated: three uses of files outside the project; a note that very long sessions were shortened for the evaluation |
| kim.nguyen@example.com | Expired | Opened with an old plugin that sent no version ("unknown version") |
| pablo.ruiz@example.com | Revoked | A later upload refused because the invite was revoked |

Invite codes, as shown in the list: henrik `INV-5RTB-3MKD`, omar `INV-4HMR-8TWC`, jun `INV-8JTK-3WQD`,
riley `INV-2KJV-5TYG`, noah `INV-7MZA-3HWP`, ellen `INV-4CXN-8RPF`, dev `INV-6GZD-2MLS`, ava `INV-9BSE-6QNC`,
alex `INV-7K2Q-9XPA`, sam `INV-8WQE-4NHB`, mei `INV-6PLD-7CRX`, jordan `INV-3DFN-6YBE`, kim `INV-9GVL-2SJU`,
pablo `INV-6HXR-4BMT`. A new invite gets a random code in the same format.

Between them, the findings cover every place a secret can be found: typed in a prompt, sent in a command,
read from a file, repeated in a reply, and session metadata.

## Known gaps

- **No sign-in.** The team pages have no authentication. The admin API uses one shared `X-Admin-Key`, which can't be put in a browser; the console needs a login or a server-side proxy before it is wired to real data.
- **The public page is not separated from the team pages.** It links to them only through "For hiring teams" in its footer. Host them apart before real use.
- **Mock data only.** Nothing persists across reloads, and the Activity page's new events are faked (section 5 of `api.js`).
- **Before a report exists,** the Confidential data and Files tabs show only counts. Their details come from the report.
- **Typeface.** The pages use the system font. The design system suggests Geist from Google Fonts; it was left out so the pages load nothing from outside.
- **No share image** (`og:image`) on the public page yet.
- **Install commands appear twice** (`index.html` and `INSTALL_COMMANDS`); change both when the real organisation is known.
- **Design checks.** The team pages are app screens and do not follow the design skill's one-section-per-screen marketing rules. See the last check results in `.taste-skill/` if present.
# inplu-ui
