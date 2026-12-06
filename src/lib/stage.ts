// Where a candidate is in the process, defined once (ported from the old UI's common.js).

import type { InviteRow, ReportRow } from './types';

export type Tone = 'neutral' | 'blue' | 'green' | 'amber' | 'red';
export type StageKey =
  | 'invited'
  | 'opened'
  | 'accepted'
  | 'shared'
  | 'submitted'
  | 'analysing'
  | 'failed'
  | 'report'
  | 'expired'
  | 'revoked';

export type Stage = {
  key: StageKey;
  label: string;
  tone: Tone;
  reached: number; // steps completed, 1–6 (see STAGE_STEPS)
  active?: boolean; // the current step is in progress
  failed?: boolean;
  ended?: boolean; // stopped early (expired or revoked)
};

export const STAGE_STEPS = ['Invited', 'Opened plugin', 'Accepted terms', 'Shared sessions', 'Submitted', 'Report ready'];

export const STAGE_FILTERS: { key: StageKey; label: string }[] = [
  { key: 'invited', label: 'Invited' },
  { key: 'opened', label: 'Opened plugin' },
  { key: 'accepted', label: 'Accepted terms' },
  { key: 'shared', label: 'Shared sessions' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'analysing', label: 'Analysing' },
  { key: 'failed', label: 'Analysis failed' },
  { key: 'report', label: 'Report ready' },
  { key: 'expired', label: 'Expired' },
  { key: 'revoked', label: 'Revoked' },
];

// The invite email goes out at most once per 2 minutes (eval-backend docs/ACCOUNTS.md): Resend waits until then.
export const INVITE_RESEND_SECONDS = 120;
export function resendWaitSeconds(lastEmailedAt: string | null, now = Date.now()): number {
  if (!lastEmailedAt) return 0;
  const left = Math.ceil((Date.parse(lastEmailedAt) + INVITE_RESEND_SECONDS * 1000 - now) / 1000);
  // Never more than the full wait, even when `now` is a little stale.
  return Math.min(INVITE_RESEND_SECONDS, Math.max(0, left));
}

export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

// First match wins: revoked, expired, report done/failed/analysing, submitted, shared, accepted, opened, invited.
export function inviteStage(inv: Pick<InviteRow, 'status' | 'completedAt' | 'expiresAt' | 'openedAt' | 'acceptedAt' | 'report'> & { sessions: number | unknown[] }): Stage {
  const sessions = Array.isArray(inv.sessions) ? inv.sessions.length : inv.sessions;
  const report = inv.report;
  const completed = Boolean(inv.completedAt) || inv.status === 'completed';

  let reached = 1;
  if (inv.openedAt) reached = 2;
  if (inv.acceptedAt) reached = 3;
  if (sessions > 0) reached = 4;
  if (completed) reached = 5;
  if (report?.status === 'done') reached = 6;

  const expired = inv.status === 'expired' || (!completed && Date.parse(inv.expiresAt) < Date.now());

  if (inv.status === 'revoked') return { key: 'revoked', label: 'Revoked', tone: 'red', reached, ended: true };
  if (expired && !completed) return { key: 'expired', label: 'Expired', tone: 'amber', reached, ended: true };
  if (report?.status === 'done') return { key: 'report', label: 'Report ready', tone: 'green', reached: 6 };
  if (report?.status === 'failed') return { key: 'failed', label: 'Analysis failed', tone: 'red', reached: 5, failed: true };
  if (report?.status === 'queued' || report?.status === 'running') return { key: 'analysing', label: 'Analysing', tone: 'blue', reached: 5, active: true };
  if (completed) return { key: 'submitted', label: 'Submitted', tone: 'neutral', reached: 5 };
  if (sessions > 0) return { key: 'shared', label: `Shared ${plural(sessions, 'session')}`, tone: 'neutral', reached: 4 };
  if (inv.acceptedAt) return { key: 'accepted', label: 'Accepted terms', tone: 'neutral', reached: 3 };
  if (inv.openedAt) return { key: 'opened', label: 'Opened plugin', tone: 'neutral', reached: 2 };
  return { key: 'invited', label: 'Invited', tone: 'neutral', reached: 1 };
}

// A report with a red flag: secrets typed or sent, or files touched outside the project.
export const isFlagged = (inv: Pick<InviteRow, 'report'>) =>
  inv.report?.status === 'done' && (inv.report.secretHygiene === 'red' || inv.report.isolation === 'violated');

// A report may be retried when it failed (unless retrying can't help), or when it has sat in queued or
// running for over 20 minutes. The backend applies the same rule (spec §7.2).
const STUCK_AFTER_MS = 20 * 60_000;
const NO_RETRY_ERRORS = ['llm_not_configured', 'input_too_large'];
export function canRetryReport(row: Pick<ReportRow, 'status' | 'error' | 'updatedAt'> | null): boolean {
  if (!row) return false;
  if (row.status === 'failed') return !NO_RETRY_ERRORS.includes(row.error ?? '');
  return (row.status === 'queued' || row.status === 'running') && Date.now() - Date.parse(row.updatedAt) > STUCK_AFTER_MS;
}
