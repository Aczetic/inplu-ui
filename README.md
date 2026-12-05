# Inplu web app

The front end of Inplu: recruiters judge candidates by how they work with AI coding agents. Candidates
install a Claude Code plugin and share the sessions they choose; the backend removes secrets and
personal details and scores the work; recruiters see the analysis, never the prompts.

| Part | Route | For |
|---|---|---|
| Landing | `/` | Recruiters evaluating the product |
| Start page | `/start?code=INV-XXXX-XXXX` | Candidates, from the invite email: install steps and download |
| Sign-in | `/login` | Recruiters (mock for now) |
| Dashboard | `/dashboard` | Overview, Candidates, candidate report, Invites, Activity, Rubric, Settings |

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

Everything goes through `src/lib/api.ts`. Today it is backed by an in-memory mock (`src/lib/mock/`) with
the same shapes as the backend admin API (eval-backend `docs/ARCHITECTURE.md` §7.2, §7.3, §10.5). To use
the real backend, replace the function bodies in `api.ts` with calls to Next.js route handlers that call
the backend server-side. The admin key must never be sent to the browser.

The scoring rubric is data, in `src/lib/rubric.ts` (draft v2). Pages render whatever dimensions it lists,
so the rubric can change without UI work.

## Status and next steps

The app runs on mock data. The next steps, in order:
1. Deploy the backend.
2. Add route handlers for the admin API.
3. Real recruiter sign-in.
4. Invite emails through Brevo, with a link to `/start?code=…`.
5. Publish the plugin under the `PLUGIN` names in `src/lib/brand.ts`.

`legacy/` holds the previous plain-HTML version for reference. Coding agents: see `AGENTS.md`.
