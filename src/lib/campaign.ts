// A campaign's end date and candidate limit (eval-backend docs/ACCOUNTS.md "Round 2, phase 2"), as the backend
// applies them. Both data sources and every page read the rules from here.
//
// A campaign takes new candidates only while all three hold, checked in this order (the first that fails is the
// reason, like the backend's closedReason()):
//   closed   its status is closed (shown as "Expired")
//   expired  its end date (expiresAt) has passed (shown as "Ended")
//   full     its candidates reach its limit (maxCandidates) (shown as "Full")
// "Candidates" are the campaign's invites in any status except revoked: a revoked invite frees its place.

import type { Campaign, ClosedReason, InviteRow } from './types';

// The backend's bound for maxCandidates (a database check too).
export const MAX_CANDIDATES_LIMIT = 100_000;

// Why the campaign takes no new candidates, or null when it does.
export function closedReason(c: Pick<Campaign, 'status' | 'expired' | 'full'>): ClosedReason | null {
  if (c.status === 'closed') return 'closed';
  if (c.expired) return 'expired';
  if (c.full) return 'full';
  return null;
}

const REASONS: ClosedReason[] = ['closed', 'expired', 'full'];
// A reason from an answer the backend sent (anything else becomes null).
export const asClosedReason = (value: unknown): ClosedReason | null => (REASONS.includes(value as ClosedReason) ? (value as ClosedReason) : null);

// The places a campaign's invites take: every one except revoked ones.
export const seatsTaken = (invites: Pick<InviteRow, 'status'>[]) => invites.filter((i) => i.status !== 'revoked').length;

// The end of a chosen day in the person's own time zone (23:59:59.999 local), as an ISO string in UTC ("…Z"),
// which is what the backend expects for expiresAt.
export function endOfDay(day: Date): string {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999).toISOString();
}

// The start of today, local time: the first day the date picker offers.
export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

// What the forms send: null means "no end date" / "no limit".
export type CampaignLimits = { expiresAt: string | null; maxCandidates: number | null };

// The first problem with an end date, as a sentence, or null.
export function checkExpiresAt(expiresAt: string | null): string | null {
  if (expiresAt === null) return null;
  const at = Date.parse(expiresAt);
  if (Number.isNaN(at)) return 'Choose an end date.';
  if (at <= Date.now()) return 'Choose an end date from today on.';
  return null;
}

// The first problem with a candidate limit, as a sentence, or null.
export function checkMaxCandidates(max: number | null): string | null {
  if (max === null) return null;
  if (!Number.isInteger(max) || max < 1 || max > MAX_CANDIDATES_LIMIT) return `Enter a limit from 1 to ${MAX_CANDIDATES_LIMIT.toLocaleString('en-GB')}.`;
  return null;
}

// Both, for an update or a new campaign (only the fields present are checked).
export function checkLimits(limits: Partial<CampaignLimits>): string | null {
  if (limits.expiresAt !== undefined) {
    const problem = checkExpiresAt(limits.expiresAt);
    if (problem) return problem;
  }
  if (limits.maxCandidates !== undefined) return checkMaxCandidates(limits.maxCandidates);
  return null;
}
