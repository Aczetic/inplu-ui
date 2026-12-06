// Plain words for codes the API sends: events, upload rejections, report errors, secret rules,
// locations and tools (ported from the old UI's common.js). Pages never show a raw code.

import { plural } from './stage';
import type { ActivityEvent, ClosedReason, Decision, Location } from './types';

export const REJECT_REASONS: Record<string, string> = {
  too_large: 'Session too large to share',
  redaction_failed: "Session couldn't be cleaned safely, so it wasn't stored",
  scan_failed: "Session couldn't be checked for secrets, so it wasn't stored",
  no_consent: 'Upload refused: terms not accepted',
  invite_completed: 'Upload refused: sessions were already submitted',
  invite_expired: 'Upload refused: the invite had expired',
  invite_revoked: 'Upload refused: the invite was revoked',
  invite_closed: 'Upload refused: the invite is closed',
  not_gzip: 'Upload refused: the file arrived in the wrong format',
};

export const ERROR_CLASSES: Record<string, string> = {
  llm_not_configured: "The evaluation service isn't set up yet.",
  llm_rate_limited: 'The evaluation service is busy. Try again in a few minutes.',
  llm_server_error: 'The evaluation service had a problem. Try again.',
  llm_timeout: 'The evaluation service took too long to answer. Try again.',
  llm_network: "The evaluation service couldn't be reached. Try again.",
  llm_invalid_output: "The evaluation came back unusable twice. Try again.",
  input_too_large: "These sessions are too long to evaluate. Retrying won't help; contact support.",
  internal_error: 'Something went wrong while writing the report. Try again.',
};

export function errorWords(errorClass: string | null): string {
  if (errorClass && ERROR_CLASSES[errorClass]) return ERROR_CLASSES[errorClass];
  if (errorClass?.startsWith('llm_rejected_')) return 'The evaluation service turned the request down. The settings need checking before a retry.';
  return "The evaluation couldn't be completed. Try again.";
}

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const pluginWords = (v: unknown) => (typeof v === 'string' && v ? `Plugin ${v}` : 'Plugin: unknown version');

// The fields event details can carry (spec §7.3); each kind uses a few of them.
type EventDetail = {
  role?: string;
  via?: string; // invite_created, invite_resent: 'apply' when it came through the careers-page link
  pluginVersion?: string | null;
  termsVersion?: string;
  parentSessionId?: string | null;
  uploadCount?: number;
  findings?: number;
  pathFlags?: number;
  reason?: string;
  sessions?: number;
  retry?: boolean;
  errorClass?: string;
  decision?: Decision;
};

// A recruiter's decision on a candidate, as a short label (badges, the timeline).
export const DECISION_LABEL: Record<Decision, string> = {
  accepted: 'Moving forward',
  rejected: 'Not selected',
};

// One event as a sentence. `problem` marks the ones shown in red.
export function describeEvent(e: Pick<ActivityEvent, 'kind' | 'detail'>): { text: string; meta?: string; problem?: boolean } {
  const d = e.detail as EventDetail;
  switch (e.kind) {
    case 'invite_created':
      if (d.via === 'apply') return { text: 'Applied through the careers-page link' };
      return { text: d.role ? `Invited for the ${d.role} role` : 'Invited' };
    case 'invite_resent': return { text: 'Invite email sent again', meta: d.via === 'apply' ? 'Asked for again through the careers-page link' : undefined };
    case 'invite_opened': return { text: 'Opened the plugin', meta: pluginWords(d.pluginVersion) };
    case 'terms_accepted': return { text: 'Accepted the terms', meta: [d.termsVersion && `Terms ${d.termsVersion}`, pluginWords(d.pluginVersion)].filter(Boolean).join(' · ') };
    case 'upload_stored': {
      let text = d.parentSessionId ? 'Shared a subagent session' : 'Shared a session';
      if ((d.uploadCount ?? 0) > 1) text += ' again, replacing the earlier copy';
      const notes = [];
      if (d.findings) notes.push(`${plural(d.findings, 'secret')} removed`);
      if (d.pathFlags) notes.push(`${plural(d.pathFlags, 'file')} outside the project`);
      return { text, meta: notes.join(' · ') || undefined };
    }
    case 'upload_rejected': return { text: (d.reason && REJECT_REASONS[d.reason]) || 'Upload refused', problem: true };
    case 'submitted': return { text: `Submitted ${plural(d.sessions ?? 0, 'session')}` };
    case 'analysis_queued': return { text: d.retry ? 'Evaluation restarted' : 'Report queued' };
    case 'analysis_started': return { text: 'Report started' };
    case 'analysis_done': return { text: 'Report ready' };
    case 'analysis_failed': return { text: 'Report failed', meta: errorWords(d.errorClass ?? null), problem: true };
    case 'invite_revoked': return { text: 'Invite revoked' };
    case 'decision_made': return { text: d.decision === 'accepted' ? 'Marked as moving forward' : d.decision === 'rejected' ? 'Marked as not selected' : 'Decision made' };
    default: return { text: capitalize(String(e.kind).replace(/_/g, ' ')) };
  }
}

// POST /admin/invites/:id/resend answers 429 { retryAfterSeconds } within 2 minutes of the last email.
export const resendWaitText = (seconds: number) => `You can resend in ${plural(Math.max(1, Math.ceil(seconds)), 'second')}.`;

// POST /v0/campaigns/:id/apply (ApplyResult) when the email already has an invite in the campaign: re-sent,
// within the 2-minute wait (retryAfterSeconds), or used up (completed, expired or revoked: nothing sent).
export function alreadyInvitedText(answer: { alreadyInvited: boolean; retryAfterSeconds?: number }): string | null {
  if (!answer.alreadyInvited) return null;
  return answer.retryAfterSeconds
    ? 'You already have an invite code. Check your email — you can ask again in a couple of minutes.'
    : 'You already have an invite code. We’ve sent it to your email again.';
}

// Why a campaign takes no new candidates (ClosedReason; the rule: src/lib/campaign.ts), in three voices:
// - CANDIDATE_CLOSED_TEXT: for candidates on the careers-page link and the downloads page;
// - INVITE_CLOSED_TEXT: for a recruiter whose invite was refused (POST /admin/invites 409);
// - CAMPAIGN_CLOSED_NOTE: under a campaign's link on its page.
export const CANDIDATE_CLOSED_TEXT: Record<ClosedReason, string> = {
  closed: 'This opening isn’t taking new candidates.',
  expired: 'This opening has closed.',
  full: 'This opening is full.',
};

export const INVITE_CLOSED_TEXT: Record<ClosedReason, string> = {
  closed: 'That campaign has expired. Reopen it to invite candidates.',
  expired: 'That campaign has passed its end date. Change the date to invite more candidates.',
  full: 'That campaign has reached its candidate limit. Raise the limit to invite more.',
};

export const CAMPAIGN_CLOSED_NOTE: Record<ClosedReason, string> = {
  closed: 'Expired campaigns keep their candidates and reports. New candidates can’t start.',
  expired: 'The end date has passed, so new candidates can’t start. Candidates and reports stay.',
  full: 'The candidate limit is reached, so new candidates can’t start. Raise the limit, or revoke an invite to free a place.',
};

const RULE_NAMES: Record<string, string> = {
  'stripe-access-token': 'Stripe live key',
  'url-with-password': 'Database URL with password',
  'github-pat': 'GitHub access token',
  'slack-bot-token': 'Slack bot token',
  'aws-access-token': 'AWS access key',
  'generic-api-key': 'API key',
  'private-key': 'Private key',
  'private-key-base64': 'Private key (base64)',
  'env-assignment-secret': 'Secret in an environment variable',
  jwt: 'Access token (JWT)',
};
export const ruleName = (ruleId: string) => RULE_NAMES[ruleId] ?? ruleId.split(/[-_]/).map(capitalize).join(' ');

// Serious (red) = typed or sent by the candidate; warning (amber) = read or repeated (spec §10.3).
export const LOCATIONS: Record<Location, { where: string; serious: boolean }> = {
  prompt: { where: 'Typed by the candidate in a prompt', serious: true },
  tool_input: { where: 'Sent by the agent in a command', serious: true },
  tool_result: { where: 'Read by the agent from a file or command output', serious: false },
  claude_text: { where: 'Repeated by the agent in its reply', serious: false },
  other: { where: 'Found in session metadata', serious: false },
};

const TOOL_WORDS: Record<string, string> = {
  Read: 'Read a file', Write: 'Wrote a file', Edit: 'Edited a file', MultiEdit: 'Edited a file',
  NotebookEdit: 'Edited a notebook', Glob: 'Listed files in', Grep: 'Searched in', Bash: 'Ran a command touching',
};
export const toolWords = (tool: string) => TOOL_WORDS[tool] ?? `Used ${tool} on`;

// "5 min ago", "3 h ago", "2 days ago"
export function timeAgo(iso: string | null): string {
  if (!iso) return 'never';
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return plural(Math.floor(s / 86400), 'day') + ' ago';
}

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// A campaign's rubric (eval-backend docs/ACCOUNTS.md "Round 2, phase 3"). The backend's 409 messages ("a campaign
// needs at least 3 dimensions", "a campaign can have at most 20 dimensions") are already plain; they're shown as a
// sentence.
export const asSentence = (message: string) => {
  const text = message.trim();
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1) + (/[.!?]$/.test(text) ? '' : '.');
};

// POST /admin/rubric/enhance: 429 { retryAfterSeconds } after 20 rewrites in an hour per account; 503 when the
// server has no AI key; 502 when the AI's answer didn't come or didn't fit the rules.
export const enhanceWaitText = (seconds: number) =>
  `You've asked the AI for a lot of rewrites this hour. Try again in ${plural(Math.max(1, Math.ceil(seconds / 60)), 'minute')}.`;
export const ENHANCE_FAILED_TEXT = 'The AI couldn’t answer this time. Try again in a moment, or write it yourself.';
export const ENHANCE_NOT_SET_UP_TEXT = 'The AI helper isn’t set up on this server. Write the dimension yourself; it saves the same way.';
