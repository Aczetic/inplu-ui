# Inplu web app

The front end of Inplu: recruiters judge candidates by how they work with AI coding agents. Candidates
install a Claude Code plugin and share the sessions they choose; the backend removes secrets and
personal details and scores the work; recruiters see the analysis, never the prompts.

| Part | Route | For |
|---|---|---|
| Landing | `/` | Recruiters evaluating the product |
| Start page | `/start?code=INV-XXXX-XXXX` | Candidates, from the invite email: install steps and download |
| Embed link | `/start?c=<campaign id>` | Candidates, from a company's careers page: the opening, then their name and email; the invite code arrives by email |
| Status | `/status?code=INV-XXXX-XXXX` | Candidates: where their application stands (linked from the decision emails) |
| Sign-in | `/login`, `/signup` | Recruiters: an account per person, signed in with a code sent by email (live data); open with the mock |
| Shared campaign | `/share/accept?token=…` | Recruiters a campaign was shared with, from the email |
| Dashboard | `/dashboard` | Overview, Campaigns, Candidates, candidate report, Invites, Activity, Rubric, Settings |

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## Stack

- Next.js 16 (App Router) and React 19 with TypeScript
- Tailwind CSS 4 and shadcn/ui (Radix)
- lucide-react icons
- next-themes (light/dark toggle)
- motion for small animations
- recharts for score charts
- sonner for toasts

## Data

Everything goes through `src/lib/api.ts`, which uses one of two sources:

- **Mock (default):** an in-memory mock (`src/lib/mock/`) with the same shapes as the backend admin API
  (eval-backend `docs/ARCHITECTURE.md` §7.2, §7.3, §10.5). No sign-in; good for demos.
- **Live:** with `NEXT_PUBLIC_DATA_SOURCE=live`, calls go to `/api/admin/…`, a route handler that forwards
  a fixed list of admin routes to the backend and adds `X-Admin-Key` and the signed-in account's
  `X-User-Id` on the server, so the key never reaches the browser. `src/lib/live/api.ts` adapts the
  backend's shapes where they differ.

### Accounts and sign-in (live data)

Each recruiter has an account (eval-backend `docs/ACCOUNTS.md`). There are no passwords:

1. `/signup` (name, work email, company) or `/login` (email) asks the backend to email a 6-digit code
   (`/api/auth/signup`, `/api/auth/code`). The code is valid for 10 minutes; a new one can be asked for
   after 2 minutes, and it replaces the earlier one. The sign-in form answers the same whether or not
   an address has an account.
2. Entering the code (`/api/auth/verify`) sets a signed, httpOnly cookie with the account's id and email
   for 7 days (`src/lib/live/session.ts`), then opens `?next=` or `/dashboard`.
3. `src/proxy.ts` requires that cookie for `/dashboard` and `/api/admin`, and the admin route sends the
   account id to the backend, which shows each account only its own campaigns and those shared with it.
4. The route handlers accept requests only from this site (Origin check) and only as JSON, and pass the
   visitor's IP (`X-Forwarded-For`) to the backend as `X-Client-Ip` for its per-IP rate limits.
5. On a campaign page, its owner can share it by email; the link (`/share/accept?token=…`) adds it to the
   colleague's account once they sign in or sign up with that address. Sign out from the user menu.

### Run on the real backend locally

1. Start eval-backend (see its README); it listens on port 4000 by default.
2. Copy `.env.example` to `.env.local` and fill it in: `BACKEND_URL=http://localhost:4000`, the backend's
   `ADMIN_API_KEY`, and `SESSION_SECRET` from `openssl rand -hex 32`.
3. `npm run dev`, open http://localhost:3000/signup and create an account. The code arrives by email
   only when the backend has `BREVO_API_KEY`; without it, the backend keeps emails in memory for its tests.

### Vercel

Set these in Project Settings > Environment Variables, then redeploy:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_DATA_SOURCE` | `live` (read at build time, so changing it needs a redeploy) |
| `BACKEND_URL` | the deployed backend's base URL, e.g. `https://api.example.com` |
| `ADMIN_API_KEY` | the backend's admin key (server-only) |
| `SESSION_SECRET` | 32+ random characters; changing it signs everyone out |
| `NEXT_PUBLIC_API_URL` | the backend's public URL, for the plugin download link (read at build time) |

On the backend, set `APP_URL` to this site's address, so the links in share, invite and decision emails open here.

Leave `NEXT_PUBLIC_DATA_SOURCE` unset (for example on preview deployments) to keep the mock.

The scoring rubric is data, in `src/lib/rubric.ts` (draft v2). Pages render whatever dimensions it lists,
so the rubric can change without UI work. Each campaign gets its own copy, which its owner and admins edit on
the campaign's page (weights, removing dimensions, their own dimensions with an optional AI rewrite); the rules
are in `src/lib/dimensions.ts`. Reports keep the rubric they were scored with (`report.rubric`).

## Status and next steps

The app runs on mock data by default and on the real backend with the variables above. The next steps, in order:
1. Deploy the backend and switch production to live data.
2. Publish the plugin under the `PLUGIN` names in `src/lib/brand.ts`.

`legacy/` holds the previous plain-HTML version for reference. Coding agents: see `AGENTS.md`.
