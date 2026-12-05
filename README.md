# Inplu web app

The front end of Inplu: recruiters judge candidates by how they work with AI coding agents. Candidates
install a Claude Code plugin and share the sessions they choose; the backend removes secrets and
personal details and scores the work; recruiters see the analysis, never the prompts.

| Part | Route | For |
|---|---|---|
| Landing | `/` | Recruiters evaluating the product |
| Start page | `/start?code=INV-XXXX-XXXX` | Candidates, from the invite email: install steps and download |
| Sign-in | `/login` | Recruiters: one shared team password with live data, open with the mock |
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
  a fixed list of admin routes to the backend and adds `X-Admin-Key` on the server, so the key never
  reaches the browser. `src/lib/live/api.ts` adapts the backend's shapes where they differ.

With live data, `/dashboard` and `/api/admin` need a session: recruiters sign in at `/login` with the shared
`DASHBOARD_PASSWORD`, which sets a signed, httpOnly cookie for 7 days (`src/lib/live/session.ts`, checked by
`src/proxy.ts` and again by the admin route). Sign out from the user menu in the sidebar.

### Run on the real backend locally

1. Start eval-backend (see its README); it listens on port 4000 by default.
2. Copy `.env.example` to `.env.local` and fill it in: `BACKEND_URL=http://localhost:4000`, the backend's
   `ADMIN_API_KEY`, a password of your choice, and `SESSION_SECRET` from `openssl rand -hex 32`.
3. `npm run dev`, open http://localhost:3000/dashboard and sign in with the password.

### Vercel

Set these in Project Settings > Environment Variables, then redeploy:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_DATA_SOURCE` | `live` (read at build time, so changing it needs a redeploy) |
| `BACKEND_URL` | the deployed backend's base URL, e.g. `https://api.example.com` |
| `ADMIN_API_KEY` | the backend's admin key |
| `DASHBOARD_PASSWORD` | the team's shared password |
| `SESSION_SECRET` | 32+ random characters; changing it signs everyone out |
| `NEXT_PUBLIC_API_URL` | the backend's public URL, for the plugin download link (read at build time) |

Leave `NEXT_PUBLIC_DATA_SOURCE` unset (for example on preview deployments) to keep the mock.

The scoring rubric is data, in `src/lib/rubric.ts` (draft v2). Pages render whatever dimensions it lists,
so the rubric can change without UI work.

## Status and next steps

The app runs on mock data by default and on the real backend with the variables above. The next steps, in order:
1. Deploy the backend and switch production to live data.
2. Per-recruiter accounts instead of the shared password.
3. Invite emails through Brevo, with a link to `/start?code=…`, and a resend endpoint.
4. Publish the plugin under the `PLUGIN` names in `src/lib/brand.ts`.

`legacy/` holds the previous plain-HTML version for reference. Coding agents: see `AGENTS.md`.
