// The real backend behind src/lib/api.ts, used when NEXT_PUBLIC_DATA_SOURCE=live. Same function names,
// arguments and return shapes as the mock (src/lib/mock/api.ts). Calls go to the route handler at
// /api/admin/…, which adds the admin key on the server (src/app/api/admin/[...path]/route.ts).
//
// Where the backend's shapes differ from src/lib/types.ts, they are adapted here:
// - candidateEmail and role can be null in the backend; the UI gets '' instead.
// - list rows' report has null verdicts until done, and `scores` and `rubric` (the snapshot it was scored with)
//   instead of `overall`, which is worked out here exactly like the report page (reportOverall in src/lib/rubric.ts).
// - GET /admin/invites/:id has no openedAt, acceptedAt or lastActivityAt; they come from the list row.
// - campaignId is null outside a campaign; the UI leaves it out instead.
// - decision, decidedAt, lastEmailedAt, candidateName and the account's settings may be missing from a backend that
//   predates them; they become null (and the backend's defaults for the settings).
// Campaigns already have the UI's shape, including `access` (owner, admin, editor or viewer); counts.processing
// becomes 0, and expiresAt, maxCandidates, expired and full become null/false, when a backend from before them
// leaves them out.

import { checkAccountUpdate, checkInvitees, cleanInvitees } from '../account';
import { checkAiFilterQuery } from '../ai-filter';
import { checkChatMessage } from '../report-chat';
import { EMAIL_NOT_SENT } from '../auth';
import { asClosedReason, checkLimits } from '../campaign';
import { ApiError } from '../mock/api';
import { checkDimension, checkEnhanceDraft, checkNewDimension, checkPicks, checkWeight, cleanDimension } from '../dimensions';
import { reportOverall } from '../rubric';
import { plural } from '../stage';
import { asSentence, ENHANCE_FAILED_TEXT, ENHANCE_NOT_SET_UP_TEXT, enhanceWaitText, INVITE_CLOSED_TEXT, resendWaitText } from '../wording';
import type {
  AccountUpdate,
  ActivityEvent,
  AiFilterResult,
  ApplyResult,
  Campaign,
  CampaignDimension,
  CampaignLimitsUpdate,
  CampaignStatus,
  CandidateState,
  CandidateStatus,
  ChatMessage,
  CreatedInvite,
  Decision,
  DecisionResult,
  DimensionFromLibrary,
  DimensionWeightUpdate,
  EnhancedDimension,
  FeedEvent,
  InviteDetail,
  InviteRow,
  InviteStatus,
  Isolation,
  BuiltinDimensionUpdate,
  LibraryDimension,
  LibraryDimensionUpdate,
  NewCampaign,
  NewLibraryDimension,
  PublicCampaign,
  PublicInvite,
  ReportRow,
  ReportStatus,
  SecretHygiene,
  RubricEntry,
  ShareRole,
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
  403: 'Your role in this campaign doesn’t allow that. Ask its owner or an admin.',
  404: 'Not found.',
  409: 'That can’t be done right now.',
  429: 'Too many requests. Wait a minute and try again.',
  500: 'The server had a problem. Try again.',
};

// A message for one status: fixed text, or built from the backend's error body (e.g. its retryAfterSeconds).
type Message = string | ((data: Record<string, unknown> | null) => string);

async function call<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, options: { body?: unknown; messages?: Record<number, Message> } = {}): Promise<T> {
  const res = await fetch(`/api/admin/${path}`, {
    method,
    // Always JSON on a POST, PATCH or DELETE, even without a body: the route handler refuses anything else.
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
  // A 409 from apply or POST /admin/invites says why the campaign takes no new candidates.
  throw new ApiError(res.status, message, res.status === 409 ? asClosedReason(data?.reason) : null);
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
type BackendDecision = { decision?: Decision | null; decidedAt?: string | null; lastEmailedAt?: string | null; candidateName?: string | null };

type BackendInviteRow = Omit<InviteRow, 'candidateEmail' | 'candidateName' | 'role' | 'report' | 'campaignId' | 'decision' | 'decidedAt' | 'lastEmailedAt'> & BackendDecision & {
  candidateEmail: string | null;
  role: string | null;
  campaignId?: string | null;
  report: {
    status: ReportStatus;
    secretHygiene: SecretHygiene | null;
    isolation: Isolation | null;
    scores?: Partial<Record<string, number>> | null; // rubric v2 reports only
    rubric?: RubricEntry[] | null; // the dimensions and weights it was scored with; reports from before have none
  } | null;
};

type BackendInviteDetail = Omit<InviteDetail, 'candidateEmail' | 'candidateName' | 'role' | 'openedAt' | 'acceptedAt' | 'lastActivityAt' | 'decision' | 'decidedAt' | 'lastEmailedAt'> & BackendDecision & {
  candidateEmail: string | null;
  role: string | null;
};

type BackendFeedEvent = ActivityEvent & { invite: { id: string; candidateEmail: string | null; candidateName?: string | null; role: string | null } };

// campaignDimensions: the keys of the row's campaign, for a report without its own rubric (the report page counts
// only the campaign's built-in dimensions then).
function toInviteRow(row: BackendInviteRow, campaignDimensions?: string[]): InviteRow {
  let report: InviteRow['report'] = null;
  if (row.report) {
    report = { status: row.report.status };
    if (row.report.secretHygiene) report.secretHygiene = row.report.secretHygiene;
    if (row.report.isolation) report.isolation = row.report.isolation;
    const rubric = Array.isArray(row.report.rubric) && row.report.rubric.length ? row.report.rubric : undefined;
    if (rubric) report.rubric = rubric;
    const overall = row.report.scores ? reportOverall({ evaluation: { scores: row.report.scores }, rubric }, campaignDimensions) : null;
    if (overall !== null) report.overall = overall;
  }
  return {
    ...row,
    candidateEmail: row.candidateEmail ?? '',
    candidateName: row.candidateName || null,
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

// GET /admin/invites: newest first. A report with its own rubric snapshot is scored with it; an older one (no
// snapshot) with the built-in weights over its campaign's dimensions, which needs the campaigns: they're asked for
// only then.
export async function listInvites(): Promise<InviteRow[]> {
  const rows = await call<BackendInviteRow[]>('GET', 'invites');
  const needCampaigns = rows.some((r) => r.campaignId && r.report?.scores && !r.report.rubric?.length);
  const campaigns = needCampaigns ? await listCampaigns().catch(() => []) : [];
  const dimensionsOf = new Map(campaigns.map((c) => [c.id, c.dimensions]));
  return rows.map((row) => toInviteRow(row, row.campaignId ? dimensionsOf.get(row.campaignId) : undefined));
}

// GET /admin/invites/:id (null for an unknown id). The progress times come from the list row.
export async function getInvite(id: string): Promise<InviteDetail | null> {
  const [detail, rows] = await Promise.all([callOrNull<BackendInviteDetail>(`invites/${encodeURIComponent(id)}`), listInvites()]);
  if (!detail) return null;
  const row = rows.find((r) => r.id === detail.id);
  return {
    ...detail,
    candidateEmail: detail.candidateEmail ?? '',
    candidateName: detail.candidateName || row?.candidateName || null,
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
  return events.map((e) => ({
    ...e,
    invite: { id: e.invite.id, candidateEmail: e.invite.candidateEmail ?? '', candidateName: e.invite.candidateName || null, role: e.invite.role ?? '' },
  }));
}

// GET /admin/reports/:inviteId (null before the candidate submits: the backend answers 404)
export async function getReport(inviteId: string): Promise<ReportRow | null> {
  return callOrNull<ReportRow>(`reports/${encodeURIComponent(inviteId)}`);
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /admin/invites, once per candidate, one after another (with candidateName when a name was given).
// Returns the new rows from a fresh list, each with `emailed` from its answer (the backend emails the code
// when the invite has an address).
// campaignId puts the invites in that campaign: required here (the account only sees invites inside its
// campaigns), and it must be an open campaign the account can see (404 otherwise, 409 when closed, 403 for
// a viewer).
export async function createInvites(input: { invitees: { email: string; name?: string }[]; role: string; campaignId?: string }): Promise<CreatedInvite[]> {
  const role = input.role.trim();
  const invitees = cleanInvitees(input.invitees);
  if (!role) throw new ApiError(400, 'Enter the role.');
  const problem = checkInvitees(invitees);
  if (problem) throw new ApiError(400, problem);
  // A recruiter sees only invites inside their campaigns, so with live data every invite needs one.
  if (!input.campaignId) throw new ApiError(400, 'Choose the campaign these candidates are applying to.');

  const created: { id: string; emailed: boolean }[] = [];
  for (const { email, name } of invitees) {
    try {
      const answer = await call<{ id: string; code: string; expiresAt: string; emailed?: boolean }>('POST', 'invites', {
        messages: {
          403: 'Your role in that campaign doesn’t allow inviting candidates.',
          404: 'That campaign wasn’t found.',
          // The backend says why the campaign takes no new candidates (closed, expired or full).
          409: (data) => INVITE_CLOSED_TEXT[asClosedReason(data?.reason) ?? 'closed'],
        },
        body: { candidateEmail: email, role, ...(name ? { candidateName: name } : {}), ...(input.campaignId ? { campaignId: input.campaignId } : {}) },
      });
      created.push({ id: answer.id, emailed: answer.emailed === true });
    } catch (err) {
      // Some invites may already exist (and be emailed); say so, so nobody sends them twice.
      const reason = err instanceof Error ? err.message : 'Something went wrong.';
      const done = created.length ? `${created.length} of ${invitees.length} invites were created. ` : '';
      throw new ApiError(err instanceof ApiError ? err.status : 500, `${done}The invite for ${email} failed: ${reason}`, err instanceof ApiError ? err.reason : null);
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

// DELETE /admin/invites/:id (the campaign's owner or an admin): the invite, its sessions, report and timeline are
// deleted for good.
export async function deleteInvite(id: string): Promise<{ ok: true }> {
  await call('DELETE', `invites/${encodeURIComponent(id)}`, {
    messages: {
      403: 'Only the campaign’s owner or an admin can delete candidates.',
      404: 'This candidate wasn’t found. They may already have been deleted.',
    },
  });
  return { ok: true };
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
      // A backend from before reasons sends only `open`: a closed one then reads as "closed".
      reason: data.open === true ? null : (asClosedReason(data.reason) ?? 'closed'),
    };
  }
  throw new ApiError(res.ok ? 500 : res.status, typeof data?.message === 'string' ? data.message : 'Something went wrong. Try again.');
}

// POST /api/apply { campaignId, name, email } (our route handler -> POST /v0/campaigns/:id/apply). The page
// words each status itself (src/components/marketing/apply-form.tsx); a 409 carries the reason (closed, expired
// or full) as ApiError.reason.
export async function applyToCampaign(id: string, candidate: { name: string; email: string }): Promise<ApplyResult> {
  const res = await fetch('/api/apply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ campaignId: id, name: candidate.name.trim(), email: candidate.email.trim() }),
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
  const message = typeof data?.message === 'string' ? data.message : 'Something went wrong. Try again.';
  throw new ApiError(res.status, message, res.status === 409 ? (asClosedReason(data?.reason) ?? 'closed') : null);
}

const INVITE_STATUSES: InviteStatus[] = ['pending', 'accepted', 'completed', 'expired', 'revoked'];

// GET /api/invite?code=… (our route handler -> the backend's public GET /v0/invites/:code). null for an unknown
// code. Not an admin call: the downloads page uses it, signed out.
export async function getPublicInvite(code: string): Promise<PublicInvite | null> {
  const res = await fetch(`/api/invite?code=${encodeURIComponent(code)}`, { cache: 'no-store' });
  if (res.status === 404 || res.status === 400) return null;
  const data = await res.json().catch(() => null);
  if (res.ok && data && INVITE_STATUSES.includes(data.status)) {
    const text = (v: unknown) => (typeof v === 'string' && v ? v : null);
    return { role: text(data.role), candidateName: text(data.candidateName), status: data.status, company: text(data.company), candidateText: text(data.candidateText) };
  }
  throw new ApiError(res.ok ? 500 : res.status, typeof data?.message === 'string' ? data.message : 'Something went wrong. Try again.');
}

// POST /api/invite/name { code, name } (our route handler -> POST /v0/invites/:code/name). The page words each
// status itself (src/components/marketing/name-step.tsx).
export async function setCandidateName(code: string, name: string): Promise<{ ok: true }> {
  const res = await fetch('/api/invite/name', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, name: name.trim() }),
    cache: 'no-store',
  });
  if (res.ok) return { ok: true };
  const data = await res.json().catch(() => null);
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

// A backend from before `processing`, or before end dates and limits, leaves them out.
type BackendCampaign = Omit<Campaign, 'counts' | 'expiresAt' | 'maxCandidates' | 'expired' | 'full'> &
  Partial<Pick<Campaign, 'expiresAt' | 'maxCandidates' | 'expired' | 'full'>> & {
    counts: Omit<Campaign['counts'], 'processing'> & { processing?: number };
  };
const toCampaign = (c: BackendCampaign): Campaign => ({
  ...c,
  counts: { ...c.counts, processing: c.counts.processing ?? 0 },
  expiresAt: c.expiresAt ?? null,
  maxCandidates: c.maxCandidates ?? null,
  expired: c.expired === true,
  full: c.full === true,
});

// GET /admin/campaigns: the account's campaigns (its own and those shared with it), newest first.
export async function listCampaigns(): Promise<Campaign[]> {
  return (await call<BackendCampaign[]>('GET', 'campaigns')).map(toCampaign);
}

// GET /admin/campaigns/:id (null for an unknown id, or one the account isn't a member of: both 404)
export async function getCampaign(id: string): Promise<Campaign | null> {
  const campaign = await callOrNull<BackendCampaign>(`campaigns/${encodeURIComponent(id)}`);
  return campaign && toCampaign(campaign);
}

// POST /admin/campaigns: 201 with the new campaign; the account becomes its owner. The picks (src/lib/dimensions.ts),
// end date and limit (src/lib/campaign.ts) are checked here first; the end date and limit are sent only when set.
// A 400 the checks can't foresee (a library dimension deleted in another tab) shows the backend's message, which
// names the key.
export async function createCampaign(input: NewCampaign): Promise<Campaign> {
  const problem = checkPicks(input.dimensions) ?? checkLimits({ expiresAt: input.expiresAt ?? null, maxCandidates: input.maxCandidates ?? null });
  if (problem) throw new ApiError(400, problem);
  const campaign = await call<BackendCampaign>('POST', 'campaigns', {
    body: {
      name: input.name.trim(),
      role: input.role.trim(),
      candidateText: input.candidateText.trim(),
      dimensions: input.dimensions.map(({ key, weight }) => ({ key, weight })),
      ...(input.expiresAt ? { expiresAt: input.expiresAt } : {}),
      ...(input.maxCandidates ? { maxCandidates: input.maxCandidates } : {}),
    },
    messages: { 400: (data) => (typeof data?.message === 'string' ? asSentence(data.message) : STATUS_TEXT[400]) },
  });
  return toCampaign(campaign);
}

// PATCH /admin/campaigns/:id { expiresAt?, maxCandidates? } (owner or admin): the updated campaign. Fields left
// out keep their value; null clears. Checked here first, so a past date reads as a sentence.
export async function updateCampaignLimits(id: string, update: CampaignLimitsUpdate): Promise<Campaign> {
  const problem = checkLimits(update);
  if (problem) throw new ApiError(400, problem);
  const campaign = await call<BackendCampaign>('PATCH', `campaigns/${encodeURIComponent(id)}`, {
    body: update,
    messages: {
      400: 'The end date must be in the future and the limit a whole number from 1 to 100,000.',
      403: 'Only the campaign’s owner or an admin can change its end date or limit.',
      404: 'No campaign with this id.',
    },
  });
  return toCampaign(campaign);
}

// POST /admin/campaigns/:id/status (owner or admin): the updated campaign.
export async function setCampaignStatus(id: string, status: CampaignStatus): Promise<Campaign> {
  const campaign = await call<BackendCampaign>('POST', `campaigns/${encodeURIComponent(id)}/status`, {
    body: { status },
    messages: { 403: 'Only the campaign’s owner or an admin can expire or reopen it.', 404: 'No campaign with this id.' },
  });
  return toCampaign(campaign);
}

// DELETE /admin/campaigns/:id (owner or admin): the campaign and everything in it are deleted for good.
export async function deleteCampaign(id: string): Promise<{ ok: true }> {
  await call('DELETE', `campaigns/${encodeURIComponent(id)}`, {
    messages: { 403: 'Only the campaign’s owner or an admin can delete it.', 404: 'This campaign wasn’t found. It may already have been deleted.' },
  });
  return { ok: true };
}

// POST /admin/campaigns/:id/share { email, role } (owner or admin): the backend emails a link to
// /share/accept?token=…; accepting adds the teammate with that role.
export async function shareCampaign(id: string, email: string, role: ShareRole): Promise<{ ok: true }> {
  const address = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(address)) throw new ApiError(400, 'Enter a valid email address.');
  return call('POST', `campaigns/${encodeURIComponent(id)}/share`, {
    body: { email: address, role },
    messages: {
      400: 'That email address wasn’t accepted. Check it and try again.',
      403: 'Only the campaign’s owner or an admin can invite team members.',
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

// ---------------------------------------------------------------------------------------------
// The account's rubric library (eval-backend docs/ACCOUNTS.md "Rubric library per account") and a campaign's own
// rubric (phase 3). Each change is checked here first (src/lib/dimensions.ts), so a refusal reads as a sentence; the
// backend's 409 messages (at most 50 in the library; at least 3, at most 20 in a campaign, or already in it) and its
// 400 for an unknown key are shown as they come.
// ---------------------------------------------------------------------------------------------

const backendSentence = (fallback: string) => (data: Record<string, unknown> | null) => (typeof data?.message === 'string' ? asSentence(data.message) : fallback);

const LIBRARY_MESSAGES: Record<number, Message> = {
  400: 'That wasn’t accepted. Check the fields and try again.',
  404: 'This dimension wasn’t found. It may have been deleted; reload the page.',
  409: backendSentence('Your library is full. Delete a dimension to add another.'),
};

const libraryPath = (id?: string) => (id ? `rubric/dimensions/${encodeURIComponent(id)}` : 'rubric/dimensions');

// GET /admin/rubric: built-ins first in rubric order, then the account's own, oldest first.
export async function listLibrary(): Promise<LibraryDimension[]> {
  const { dimensions } = await call<{ dimensions: LibraryDimension[] }>('GET', 'rubric');
  return dimensions;
}

// POST /admin/rubric/dimensions: 201 with the new dimension (default weight 1).
export async function addLibraryDimension(input: NewLibraryDimension): Promise<LibraryDimension> {
  const dimension = cleanDimension(input);
  const problem = checkNewDimension(dimension);
  if (problem) throw new ApiError(400, problem.message);
  return call('POST', libraryPath(), { body: dimension, messages: LIBRARY_MESSAGES });
}

// PATCH /admin/rubric/dimensions/:id: the updated dimension.
export async function updateLibraryDimension(id: string, update: LibraryDimensionUpdate): Promise<LibraryDimension> {
  const changes = cleanDimension(update);
  const problem = checkDimension(changes);
  if (problem) throw new ApiError(400, problem.message);
  return call('PATCH', libraryPath(id), { body: changes, messages: LIBRARY_MESSAGES });
}

// DELETE /admin/rubric/dimensions/:id: { ok: true }. Sent without a body (the route handler passes none on).
export async function deleteLibraryDimension(id: string): Promise<{ ok: true }> {
  await call('DELETE', libraryPath(id), { messages: LIBRARY_MESSAGES });
  return { ok: true };
}

// PATCH /admin/rubric/builtin/:key: the built-in with the account's text (edited: true). Anchors can't be cleared.
export async function updateBuiltinDimension(key: string, update: BuiltinDimensionUpdate): Promise<LibraryDimension> {
  const changes = cleanDimension(update);
  const problem = checkDimension(changes);
  if (problem) throw new ApiError(400, problem.message);
  return call('PATCH', `rubric/builtin/${encodeURIComponent(key)}`, { body: changes, messages: LIBRARY_MESSAGES });
}

// DELETE /admin/rubric/builtin/:key: back to the default text. Sent without a body.
export async function resetBuiltinDimension(key: string): Promise<{ ok: true }> {
  await call('DELETE', `rubric/builtin/${encodeURIComponent(key)}`, { messages: LIBRARY_MESSAGES });
  return { ok: true };
}

const DIMENSION_MESSAGES: Record<number, Message> = {
  400: backendSentence('That wasn’t accepted. Reload the page and try again.'),
  403: 'Only the campaign’s owner or an admin can change its rubric.',
  404: 'This dimension or campaign wasn’t found. It may have been removed; reload the page.',
  409: backendSentence('That change would leave the campaign with too few or too many dimensions.'),
};

const dimensionPath = (campaignId: string, dimensionId?: string) =>
  `campaigns/${encodeURIComponent(campaignId)}/dimensions${dimensionId ? `/${encodeURIComponent(dimensionId)}` : ''}`;

// GET /admin/campaigns/:id/dimensions: in position order.
export async function listDimensions(campaignId: string): Promise<CampaignDimension[]> {
  const { dimensions } = await call<{ dimensions: CampaignDimension[] }>('GET', dimensionPath(campaignId), { messages: { 404: 'No campaign with this id.' } });
  return dimensions;
}

// POST /admin/campaigns/:id/dimensions { key, weight? }: 201 with the copy of the library dimension (at the end).
export async function addDimension(campaignId: string, input: DimensionFromLibrary): Promise<CampaignDimension> {
  if (input.weight !== undefined) {
    const problem = checkWeight(input.weight);
    if (problem) throw new ApiError(400, problem);
  }
  const body = input.weight === undefined ? { key: input.key } : { key: input.key, weight: input.weight };
  return call('POST', dimensionPath(campaignId), { body, messages: DIMENSION_MESSAGES });
}

// PATCH /admin/campaigns/:id/dimensions/:dimId { weight }: the updated dimension.
export async function updateDimension(campaignId: string, dimensionId: string, update: DimensionWeightUpdate): Promise<CampaignDimension> {
  const problem = checkWeight(update.weight);
  if (problem) throw new ApiError(400, problem);
  return call('PATCH', dimensionPath(campaignId, dimensionId), { body: { weight: update.weight }, messages: DIMENSION_MESSAGES });
}

// DELETE /admin/campaigns/:id/dimensions/:dimId: { ok: true }. Sent without a body (the route handler passes none on).
export async function deleteDimension(campaignId: string, dimensionId: string): Promise<{ ok: true }> {
  await call('DELETE', dimensionPath(campaignId, dimensionId), { messages: DIMENSION_MESSAGES });
  return { ok: true };
}

// POST /admin/rubric/enhance { name, measures }: the AI's rewrite (name, measures and all three levels). Nothing is
// stored; the page shows it next to the draft, and only "Use suggestion" puts it in the form.
export async function enhanceDimension(draft: { name: string; measures: string }): Promise<EnhancedDimension> {
  const problem = checkEnhanceDraft(draft);
  if (problem) throw new ApiError(400, problem);
  return call('POST', 'rubric/enhance', {
    body: { name: draft.name.trim(), measures: draft.measures.trim() },
    messages: {
      429: (data) => enhanceWaitText(typeof data?.retryAfterSeconds === 'number' ? data.retryAfterSeconds : 3600),
      502: ENHANCE_FAILED_TEXT,
      503: ENHANCE_NOT_SET_UP_TEXT,
    },
  });
}

// POST /admin/campaigns/:id/ai-filter { query }: invite ids in the campaign, best match first, with reasons. The
// backend's messages for 400, 429 and 502 are already plain ("the AI filter took too long; try a simpler request"),
// so they're shown as sentences; 503 means the server has no AI key.
export async function aiFilter(campaignId: string, query: string): Promise<AiFilterResult> {
  const problem = checkAiFilterQuery(query);
  if (problem) throw new ApiError(400, problem);
  const answer = await call<Partial<AiFilterResult>>('POST', `campaigns/${encodeURIComponent(campaignId)}/ai-filter`, {
    body: { query: query.trim() },
    messages: {
      400: 'That request wasn’t accepted. Describe the candidates in 3 to 500 characters.',
      404: 'This campaign wasn’t found, or it isn’t shared with you.',
      429: (data) =>
        typeof data?.retryAfterSeconds === 'number'
          ? `${asSentence(typeof data.message === 'string' ? data.message : 'Too many AI requests this hour')} You can ask again in about ${plural(Math.max(1, Math.ceil(data.retryAfterSeconds / 60)), 'minute')}.`
          : backendSentence('Too many AI requests this hour. Try again later.')(data),
      502: backendSentence('The AI filter couldn’t answer. Try again in a moment.'),
      503: backendSentence('The AI filter isn’t set up on this server.'),
    },
  });
  const candidates = Array.isArray(answer.candidates)
    ? answer.candidates.filter((c): c is { id: string; reason: string } => typeof c?.id === 'string').map((c) => ({ id: c.id, reason: typeof c.reason === 'string' ? c.reason : '' }))
    : [];
  return { candidates, ...(typeof answer.note === 'string' && answer.note ? { note: answer.note } : {}) };
}

// The report chat: GET, POST and DELETE /admin/invites/:id/chat. The backend's 429/502/503 messages are plain
// ("too many questions this hour"), so they're shown as sentences.
const CHAT_MESSAGES: Record<number, Message> = {
  400: 'That question wasn’t accepted. Ask in 1 to 1000 characters.',
  404: 'This candidate wasn’t found, their report isn’t ready, or the campaign isn’t shared with you.',
  429: backendSentence('Too many questions this hour. Try again later.'),
  502: backendSentence('The AI couldn’t answer. Try again in a moment.'),
  503: backendSentence('The report chat isn’t set up on this server.'),
};

export async function listChat(inviteId: string): Promise<ChatMessage[]> {
  const answer = await call<{ messages?: ChatMessage[] }>('GET', `invites/${encodeURIComponent(inviteId)}/chat`, { messages: CHAT_MESSAGES });
  return Array.isArray(answer.messages) ? answer.messages : [];
}

export async function askChat(inviteId: string, message: string): Promise<ChatMessage> {
  const problem = checkChatMessage(message);
  if (problem) throw new ApiError(400, problem);
  const answer = await call<{ reply: ChatMessage }>('POST', `invites/${encodeURIComponent(inviteId)}/chat`, {
    body: { message: message.trim() },
    messages: CHAT_MESSAGES,
  });
  return answer.reply;
}

export function clearChat(inviteId: string): Promise<{ ok: true }> {
  return call('DELETE', `invites/${encodeURIComponent(inviteId)}/chat`, { messages: CHAT_MESSAGES });
}
