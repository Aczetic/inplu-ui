// The "Ask AI" filter over one campaign's candidates (eval-backend docs/ACCOUNTS.md "Round 2, phase 4"):
// POST /admin/campaigns/:id/ai-filter { query } → { candidates: [{ id, reason }], note? }, best match first. Any
// member may ask; 20 an hour per account. The backend's AI reads only scores, checks and report summaries (never
// prompts), and nothing is stored. The page shows the matching rows from data it already loaded.

import type { AiFilterResult } from './types';

export const AI_FILTER_QUERY_MIN = 3;
export const AI_FILTER_QUERY_MAX = 500;

// The request as the backend takes it: 3–500 characters after trimming.
export function checkAiFilterQuery(query: string): string | null {
  const text = query.trim();
  if (text.length < AI_FILTER_QUERY_MIN) return 'Describe the candidates you want to see, in a few words.';
  if (text.length > AI_FILTER_QUERY_MAX) return `Keep the request to ${AI_FILTER_QUERY_MAX} characters or fewer.`;
  return null;
}

// A filter in use on a list: the campaign it ran in, what was asked, and the answer.
export type ActiveAiFilter = { campaignId: string; query: string; result: AiFilterResult };

// The loaded rows the answer names, in the answer's order, each with its reason. Ids that aren't in the loaded
// rows (e.g. a candidate deleted since) are left out.
export function aiFilterRows<T extends { inv: { id: string } }>(rows: T[], result: AiFilterResult): (T & { reason: string })[] {
  const byId = new Map(rows.map((r) => [r.inv.id, r]));
  const seen = new Set<string>();
  return result.candidates.flatMap(({ id, reason }) => {
    const row = byId.get(id);
    if (!row || seen.has(id)) return [];
    seen.add(id);
    return [{ ...row, reason }];
  });
}
