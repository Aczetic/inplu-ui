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
