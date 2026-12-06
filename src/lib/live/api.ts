// The real backend behind src/lib/api.ts, used when NEXT_PUBLIC_DATA_SOURCE=live. Same function names,
// arguments and return shapes as the mock (src/lib/mock/api.ts). Calls go to the route handler at
// /api/admin/…, which adds the admin key on the server (src/app/api/admin/[...path]/route.ts).
//
// Where the backend's shapes differ from src/lib/types.ts, they are adapted here:
// - candidateEmail and role can be null in the backend; the UI gets '' instead.
// - list rows' report has null verdicts until done, and `scores` instead of `overall`.
// - GET /admin/invites/:id has no openedAt, acceptedAt or lastActivityAt; they come from the list row.
// - campaignId is null outside a campaign; the UI leaves it out instead.
// - decision, decidedAt, lastEmailedAt and the account's settings may be missing from a backend that predates them;
//   they become null (and the backend's defaults for the settings).
// Campaigns already have the UI's shape, including `access` (owner or viewer).

import { checkAccountUpdate } from '../account';
import { EMAIL_NOT_SENT } from '../auth';
import { ApiError } from '../mock/api';
import { overallScore, type DimensionId } from '../rubric';
import { resendWaitText } from '../wording';
import type {
  AccountUpdate,
  ActivityEvent,
  ApplyResult,
  Campaign,
  CampaignStatus,
  CandidateState,
  CandidateStatus,
  CreatedInvite,
  Decision,
  DecisionResult,
  FeedEvent,
  InviteDetail,
  InviteRow,
  Isolation,
  NewCampaign,
  PublicCampaign,
  ReportRow,
  ReportStatus,
  SecretHygiene,
  User,
} from '../types';

// ---------------------------------------------------------------------------------------------
// Fetch helper
// ---------------------------------------------------------------------------------------------

// Plain words for each status. The backend's own messages are written for developers, so they're
// only shown for our route handler's 502/503 answers, which are already written for people.
const STATUS_TEXT: Record<number, string> = {
  400: 'Something in the request wasn’t accepted. Check it and try again.',
  401: 'Your session has ended. Sign in again.',
  403: 'Only the campaign’s owner can do that.',
  404: 'Not found.',
  409: 'That can’t be done right now.',
  429: 'Too many requests. Wait a minute and try again.',
  500: 'The server had a problem. Try again.',
};

// A message for one status: fixed text, or built from the backend's error body (e.g. its retryAfterSeconds).
type Message = string | ((data: Record<string, unknown> | null) => string);

async function call<T>(method: 'GET' | 'POST' | 'PATCH', path: string, options: { body?: unknown; messages?: Record<number, Message> } = {}): Promise<T> {
  const res = await fetch(`/api/admin/${path}`, {
    method,
    // Always JSON on a POST or PATCH, even without a body: the route handler refuses anything else.
    headers: method === 'GET' ? undefined : { 'Content-Type': 'application/json' },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => null);
  if (res.ok) return data as T;

  // The session expired while the page was open: go back to sign-in, then return here.
  // A full page load (this isn't a component, so there's no router), and the proxy checks again.
  if (res.status === 401 && typeof window !== 'undefined') {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }
  const custom = options.messages?.[res.status];
  const message = (typeof custom === 'function' ? custom(data) : custom) ?? STATUS_TEXT[res.status] ?? data?.message ?? 'Something went wrong. Try again.';
  throw new ApiError(res.status, message);
}

// Like call(), but a 404 becomes null (the mock's answer for "nothing here").
async function callOrNull<T>(path: string): Promise<T | null> {
  try {
    return await call<T>('GET', path);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

// ---------------------------------------------------------------------------------------------
// Backend shapes, where they differ from src/lib/types.ts
// ---------------------------------------------------------------------------------------------

// Fields a backend from before them may not send.
type BackendDecision = { decision?: Decision | null; decidedAt?: string | null; lastEmailedAt?: string | null };

type BackendInviteRow = Omit<InviteRow, 'candidateEmail' | 'role' | 'report' | 'campaignId' | 'decision' | 'decidedAt' | 'lastEmailedAt'> & BackendDecision & {
  candidateEmail: string | null;
  role: string | null;
  campaignId?: string | null;
  report: {
    status: ReportStatus;
    secretHygiene: SecretHygiene | null;
    isolation: Isolation | null;
    scores?: Partial<Record<DimensionId, number>> | null; // coming soon; may be missing
  } | null;
};

type BackendInviteDetail = Omit<InviteDetail, 'candidateEmail' | 'role' | 'openedAt' | 'acceptedAt' | 'lastActivityAt' | 'decision' | 'decidedAt' | 'lastEmailedAt'> & BackendDecision & {
  candidateEmail: string | null;
  role: string | null;
};

type BackendFeedEvent = ActivityEvent & { invite: { id: string; candidateEmail: string | null; role: string | null } };

function toInviteRow(row: BackendInviteRow): InviteRow {
  let report: InviteRow['report'] = null;
  if (row.report) {
    report = { status: row.report.status };
    if (row.report.secretHygiene) report.secretHygiene = row.report.secretHygiene;
    if (row.report.isolation) report.isolation = row.report.isolation;
    const overall = row.report.scores ? overallScore(row.report.scores) : null;
    if (overall !== null) report.overall = overall;
  }
  return {
    ...row,
    candidateEmail: row.candidateEmail ?? '',
    role: row.role ?? '',
    report,
    campaignId: row.campaignId ?? undefined,
    decision: row.decision ?? null,
    decidedAt: row.decidedAt ?? null,
    lastEmailedAt: row.lastEmailedAt ?? null,
  };
}

type BackendUser = Pick<User, 'id' | 'email' | 'name' | 'company'> & Partial<Pick<User, 'website' | 'replyTo' | 'inviteTtlDays' | 'roles'>>;

function toUser(user: BackendUser): User {
  return {
    ...user,
    website: user.website ?? null,
    replyTo: user.replyTo ?? null,
    inviteTtlDays: user.inviteTtlDays ?? 14, // the backend's default (docs/ACCOUNTS.md)
    roles: user.roles ?? [],
  };
}

// ---------------------------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------------------------

// GET /admin/invites: newest first.
export async function listInvites(): Promise<InviteRow[]> {
  const rows = await call<BackendInviteRow[]>('GET', 'invites');
  return rows.map(toInviteRow);
}

// GET /admin/invites/:id (null for an unknown id). The progress times come from the list row.
export async function getInvite(id: string): Promise<InviteDetail | null> {
  const [detail, rows] = await Promise.all([callOrNull<BackendInviteDetail>(`invites/${encodeURIComponent(id)}`), listInvites()]);
  if (!detail) return null;
  const row = rows.find((r) => r.id === detail.id);
  return {
    ...detail,
    candidateEmail: detail.candidateEmail ?? '',
    role: detail.role ?? '',
    decision: detail.decision ?? null,
    decidedAt: detail.decidedAt ?? null,
    lastEmailedAt: detail.lastEmailedAt ?? row?.lastEmailedAt ?? null,
    openedAt: row?.openedAt ?? null,
    acceptedAt: row?.acceptedAt ?? null,
    lastActivityAt: row?.lastActivityAt ?? null,
  };
}

// GET /admin/invites/:id/events: oldest first. [] for an unknown id, like the mock.
export async function listInviteEvents(id: string): Promise<ActivityEvent[]> {
  return (await callOrNull<ActivityEvent[]>(`invites/${encodeURIComponent(id)}/events`)) ?? [];
}

// GET /admin/events?limit&beforeId: newest first. beforeId = the oldest id already shown.
export async function listEvents({ limit = 50, beforeId }: { limit?: number; beforeId?: string }): Promise<FeedEvent[]> {
  const query = new URLSearchParams({ limit: String(limit) });
  if (beforeId) query.set('beforeId', beforeId);
  const events = await call<BackendFeedEvent[]>('GET', `events?${query}`);
  return events.map((e) => ({ ...e, invite: { id: e.invite.id, candidateEmail: e.invite.candidateEmail ?? '', role: e.invite.role ?? '' } }));
}

// GET /admin/reports/:inviteId (null before the candidate submits: the backend answers 404)
export async function getReport(inviteId: string): Promise<ReportRow | null> {
  return callOrNull<ReportRow>(`reports/${encodeURIComponent(inviteId)}`);
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /admin/invites, once per email, one after another. Returns the new rows from a fresh list, each with
// `emailed` from its answer (the backend emails the code when the invite has an address).
// campaignId puts the invites in that campaign: required here (the account only sees invites inside its
// campaigns), and it must be an open campaign the account can see (404 otherwise, 409 when closed).
export async function createInvites(input: { emails: string[]; role: string; campaignId?: string }): Promise<CreatedInvite[]> {
  const role = input.role.trim();
  const emails = [...new Set(input.emails.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  if (!role) throw new ApiError(400, 'Enter the role.');
  if (emails.length === 0) throw new ApiError(400, 'Enter at least one email address.');
  const bad = emails.find((e) => !EMAIL_PATTERN.test(e));
  if (bad) throw new ApiError(400, `${bad} isn't a valid email address.`);
  // A recruiter sees only invites inside their campaigns, so with live data every invite needs one.
  if (!input.campaignId) throw new ApiError(400, 'Choose the campaign these candidates are applying to.');

  const created: { id: string; emailed: boolean }[] = [];
  for (const email of emails) {
    try {
      const answer = await call<{ id: string; code: string; expiresAt: string; emailed?: boolean }>('POST', 'invites', {
        messages: { 404: 'That campaign wasn’t found.', 409: 'That campaign is closed. Reopen it to invite candidates.' },
        body: { candidateEmail: email, role, ...(input.campaignId ? { campaignId: input.campaignId } : {}) },
      });
      created.push({ id: answer.id, emailed: answer.emailed === true });
    } catch (err) {
      // Some invites may already exist (and be emailed); say so, so nobody sends them twice.
      const reason = err instanceof Error ? err.message : 'Something went wrong.';
      const done = created.length ? `${created.length} of ${emails.length} invites were created. ` : '';
      throw new ApiError(err instanceof ApiError ? err.status : 500, `${done}The invite for ${email} failed: ${reason}`);
    }
  }

  const rows = await listInvites();
  return created.flatMap(({ id, emailed }) => {
    const row = rows.find((r) => r.id === id);
    return row ? [{ ...row, emailed }] : [];
  });
}

// POST /admin/invites/:id/revoke. Revoking twice returns the same answer; 404 unknown, 409 completed.
export async function revokeInvite(id: string): Promise<{ ok: true; status: 'revoked'; revokedAt: string }> {
  return call('POST', `invites/${encodeURIComponent(id)}/revoke`, {
    messages: { 404: 'No candidate with this id.', 409: 'Submitted sessions can’t be revoked.' },
  });
}

// POST /admin/reports/:inviteId/retry. 404 without a report, 409 when it can't be retried.
export async function retryReport(inviteId: string): Promise<{ ok: true; status: 'queued' }> {
  return call('POST', `reports/${encodeURIComponent(inviteId)}/retry`, {
    messages: { 404: 'There is no report for this candidate yet.', 409: 'This evaluation can’t be restarted right now.' },
  });
}

// POST /admin/invites/:id/decision: records the decision and emails the candidate when the invite has an
// address. Final: 409 if already decided (or not submitted yet).
export async function decideInvite(id: string, decision: Decision): Promise<DecisionResult> {
  const answer = await call<Partial<DecisionResult>>('POST', `invites/${encodeURIComponent(id)}/decision`, {
    body: { decision },
    messages: {
      404: 'No candidate with this id.',
      409: 'A decision was already made for this candidate, or they haven’t submitted yet. Reload the page to see where they are.',
    },
  });
  return { ok: true, decision: answer.decision ?? decision, decidedAt: answer.decidedAt ?? new Date().toISOString(), emailed: answer.emailed === true };
}

const CANDIDATE_STATES: CandidateState[] = ['not_started', 'in_review', 'accepted', 'not_selected', 'expired', 'revoked'];

// GET /api/status?code=… (our route handler, which asks the backend's public GET /v0/invites/:code/status).
// null for an unknown code. Not an admin call: the candidate's /status page uses it, signed out.
export async function getCandidateStatus(code: string): Promise<CandidateStatus | null> {
  const res = await fetch(`/api/status?code=${encodeURIComponent(code)}`, { cache: 'no-store' });
  if (res.status === 404) return null;
  const data = await res.json().catch(() => null);
  if (res.ok && data && CANDIDATE_STATES.includes(data.state)) {
    return { role: typeof data.role === 'string' ? data.role : null, company: typeof data.company === 'string' ? data.company : null, state: data.state };
  }
  const message = res.status === 429 ? 'Too many checks. Wait a minute and try again.' : 'We couldn’t check right now. Try again in a minute.';
  throw new ApiError(res.ok ? 500 : res.status, message);
}

// POST /admin/invites/:id/resend: the backend emails the invite again while the request waits. 409 when the
// invite is closed or has no email address; 429 { retryAfterSeconds } within 2 minutes of the last email;
// 502/503 when the email couldn't be sent.
export async function resendInvite(id: string): Promise<{ ok: true }> {
  await call('POST', `invites/${encodeURIComponent(id)}/resend`, {
    messages: {
      404: 'No candidate with this id.',
      409: 'This invite can’t be sent again: the candidate has already submitted, the invite was revoked or has expired, or there’s no email address.',
      // With retryAfterSeconds: within 2 minutes of the last email. Without: the server's hourly email cap.
      429: (data) =>
        typeof data?.retryAfterSeconds === 'number' ? resendWaitText(data.retryAfterSeconds) : 'Too many emails are being sent right now. Try again later.',
      502: EMAIL_NOT_SENT,
      503: EMAIL_NOT_SENT,
    },
  });
  return { ok: true };
}

// GET /api/campaign?c=<id> (our route handler, which asks the backend's public GET /v0/campaigns/:id).
// null for an unknown or malformed id. Not an admin call: the careers-page link (/start?c=) uses it, signed out.
export async function getPublicCampaign(id: string): Promise<PublicCampaign | null> {
  const res = await fetch(`/api/campaign?c=${encodeURIComponent(id)}`, { cache: 'no-store' });
  if (res.status === 404 || res.status === 400) return null;
  const data = await res.json().catch(() => null);
  if (res.ok && data && typeof data.role === 'string') {
    return {
      role: data.role,
      company: typeof data.company === 'string' && data.company ? data.company : null,
      candidateText: typeof data.candidateText === 'string' ? data.candidateText : '',
      open: data.open === true,
    };
  }
  throw new ApiError(res.ok ? 500 : res.status, typeof data?.message === 'string' ? data.message : 'Something went wrong. Try again.');
}

// POST /api/apply { campaignId, email } (our route handler -> POST /v0/campaigns/:id/apply). The page words
// each status itself (src/components/marketing/campaign-start.tsx).
export async function applyToCampaign(id: string, email: string): Promise<ApplyResult> {
  const res = await fetch('/api/apply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ campaignId: id, email: email.trim() }),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => null);
  if (res.ok) {
    const wait = data?.retryAfterSeconds;
    return {
      ok: true,
      alreadyInvited: data?.alreadyInvited === true,
      alreadyUsed: data?.alreadyUsed === true,
      ...(typeof wait === 'number' && wait > 0 ? { retryAfterSeconds: wait } : {}),
    };
  }
  throw new ApiError(res.status, typeof data?.message === 'string' ? data.message : 'Something went wrong. Try again.');
}

// GET /admin/me: the signed-in account.
export async function getMe(): Promise<User> {
  const { user } = await call<{ user: BackendUser }>('GET', 'me');
  return toUser(user);
}

// PATCH /admin/me: saves any of the account's settings and returns the updated account. Checked here first
// (src/lib/account.ts), so a refusal reads as a sentence rather than the generic 400.
export async function updateMe(update: AccountUpdate): Promise<User> {
  const problem = checkAccountUpdate(update);
  if (problem) throw new ApiError(400, problem);
  const answer = await call<{ user: BackendUser } | BackendUser>('PATCH', 'me', {
    body: update,
    messages: { 400: 'That wasn’t accepted. Check the fields and try again.' },
  });
  return toUser('user' in answer ? answer.user : answer);
}

// GET /admin/campaigns: the account's campaigns (its own and those shared with it), newest first.
export async function listCampaigns(): Promise<Campaign[]> {
  return call<Campaign[]>('GET', 'campaigns');
}

// GET /admin/campaigns/:id (null for an unknown id, or one the account isn't a member of: both 404)
export async function getCampaign(id: string): Promise<Campaign | null> {
  return callOrNull<Campaign>(`campaigns/${encodeURIComponent(id)}`);
}

// POST /admin/campaigns: 201 with the new campaign; the account becomes its owner.
export async function createCampaign(input: NewCampaign): Promise<Campaign> {
  return call<Campaign>('POST', 'campaigns', {
    body: { name: input.name.trim(), role: input.role.trim(), candidateText: input.candidateText.trim(), dimensions: input.dimensions },
  });
}

// POST /admin/campaigns/:id/status (owner only): the updated campaign.
export async function setCampaignStatus(id: string, status: CampaignStatus): Promise<Campaign> {
  return call<Campaign>('POST', `campaigns/${encodeURIComponent(id)}/status`, {
    body: { status },
    messages: { 403: 'Only the campaign’s owner can open or close it.', 404: 'No campaign with this id.' },
  });
}

// POST /admin/campaigns/:id/share (owner only): the backend emails a link to /share/accept?token=….
export async function shareCampaign(id: string, email: string): Promise<{ ok: true }> {
  const address = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(address)) throw new ApiError(400, 'Enter a valid email address.');
  return call('POST', `campaigns/${encodeURIComponent(id)}/share`, {
    body: { email: address },
    messages: {
      400: 'That email address wasn’t accepted. Check it and try again.',
      403: 'Only the campaign’s owner can share it.',
      404: 'No campaign with this id.',
      502: EMAIL_NOT_SENT,
      503: EMAIL_NOT_SENT,
    },
  });
}

// POST /admin/shares/accept: adds the shared campaign to the account. 400 when the link is expired,
// already used, or was sent to a different email address (the backend doesn't say which).
export async function acceptShare(token: string): Promise<{ campaignId: string }> {
  return call('POST', 'shares/accept', {
    body: { token },
    messages: {
      400: 'This link has expired, was already used, or was sent to a different email address. Ask the person who shared the campaign to send it again.',
    },
  });
}
