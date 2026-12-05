# UI backlog

Ideas and gaps noticed while building other parts. Newest at the bottom. Each line: what, why, where.
Strike an item through (or delete it) when it's done.

## Open

- **Show the plugin's API status on the downloads page.** If the backend is down, candidates find out only
  when the share command fails. A small "Service status: working" line (from `/health`) would set
  expectations. Where: `src/app/(marketing)/start/claude-code/page.tsx`.
- **Rubric version on reports.** Reports scored with an older rubric (v1: 4 dimensions) show most bars as
  "not scored". Show "Scored with rubric v1" and only that version's dimensions. Where:
  `src/components/candidate/report-tab.tsx`, using `report.rubricVersion`.
- **Data retention date on the candidate page.** The backend now deletes everything `RETENTION_DAYS` after
  completion. Show "Deleted on <date>" so recruiters export or decide before then. Where: candidate header.
- **Campaign links on the downloads page.** `/start?c=<id>` should show the campaign's role and text (from
  our data, never from the URL) and ask for the candidate's email. Today it ignores `?c=`. Where:
  `src/app/(marketing)/start/page.tsx`.
- **Invites into a campaign.** "Invite candidates" can't pick a campaign yet (`createInvites` has no
  `campaignId`). Where: `src/components/dashboard/invites.tsx`.
- **Edit a campaign's rubric before it locks.** Only possible at creation today. Where: campaign page.
- **Overview by campaign.** The average score mixes rubrics ("across all campaigns"); a per-campaign
  breakdown would be fairer. Where: `src/components/dashboard/overview.tsx`.
