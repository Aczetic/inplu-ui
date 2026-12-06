// The in-memory mock behind src/lib/api.ts. Same function names, arguments and return shapes as the
// backend admin API (spec §7.2, §7.3, §10.5). Data lives in ./data.ts; changes (new invites, revokes,
// retries, campaigns, shares, decisions, settings) last until the module reloads. There is no sign-in with the mock: every
// call acts for one demo account (ME in ./data.ts).

import { checkAccountUpdate, cleanRoles } from '../account';
import { chosenDimensions, MIN_CAMPAIGN_DIMENSIONS, overallScore } from '../rubric';
import { canRetryReport, isFlagged, resendWaitSeconds } from '../stage';
import { resendWaitText } from '../wording';
import type {
  AccountUpdate,
  ActivityEvent,
  ApplyResult,
  Campaign,
  CampaignStatus,
  CandidateStatus,
  CreatedInvite,
  Decision,
  DecisionResult,
  FeedEvent,
  InviteDetail,
  InviteRow,
  NewCampaign,
  PublicCampaign,
  ReportRow,
  User,
} from '../types';
import { CAMPAIGNS, INVITES, LOADED_AT, ME, MOCK_IDS, findCampaign, findInvite, findInviteByCode, makeInvite, pushEvent, type MockCampaign, type MockInvite } from './data';

// Errors carry the HTTP status, like a real fetch wrapper would.
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

// Pretend network latency (150–300 ms) so loading states are visible.
const delay = () => new Promise((resolve) => setTimeout(resolve, 150 + Math.random() * 150));

// Return copies so pages can't change the mock data by accident.
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const nowIso = () => new Date().toISOString();

const lastActivityAt = (inv: MockInvite) => inv.events.reduce((latest, e) => (e.at > latest ? e.at : latest), inv.createdAt);

// ---------------------------------------------------------------------------------------------
// Demo ticker: every 30 seconds after load, one candidate takes their next scripted step, so the
// live feed and the pages visibly move. A retried evaluation starts after 10 s and finishes after 40 s
// when the candidate has a report waiting. Runs lazily at the start of every call.
// ---------------------------------------------------------------------------------------------

const TICK_MS = 30_000;
const RETRY_START_MS = 10_000;
const RETRY_DONE_MS = 40_000;

type Step = { id: string; apply: (inv: MockInvite, now: string) => void };

const TICKER_STEPS: Step[] = [
  {
    id: MOCK_IDS.henrik, // opens the plugin
    apply(inv, now) {
      inv.openedAt = now;
      pushEvent(inv, 'invite_opened', { pluginVersion: '0.1.0' }, now);
    },
  },
  {
    id: MOCK_IDS.omar, // accepts the terms
    apply(inv, now) {
      inv.status = 'accepted';
      inv.acceptedAt = now;
      inv.consents.push({ termsVersion: 'v1', acceptedAt: now, pluginVersion: '0.1.0', ip: '203.0.113.24' });
      pushEvent(inv, 'terms_accepted', { termsVersion: 'v1', pluginVersion: '0.1.0' }, now);
    },
  },
  {
    id: MOCK_IDS.dev, // the running report finishes
    apply(inv, now) {
      if (inv.reportRow?.status !== 'running') return;
      finishReport(inv, now);
    },
  },
  {
    id: MOCK_IDS.jun, // shares a smaller session
    apply(inv, now) {
      const s = { sessionId: '1c94e6a2', projectCwd: '/Users/[USER]/interview/checkout-form', receivedAt: now, uploadCount: 1, prompts: 15, subagents: 0, findings: 0, pathFlags: 0 };
      inv.sessions.push(s);
      pushEvent(inv, 'upload_stored', { sessionId: s.sessionId, parentSessionId: null, lines: 264, findings: 0, pathFlags: 0, uploadCount: 1 }, now);
    },
  },
  {
    id: MOCK_IDS.ellen, // the queued report starts
    apply(inv, now) {
      if (inv.reportRow?.status !== 'queued') return;
      inv.reportRow = { ...inv.reportRow, status: 'running', updatedAt: now };
      pushEvent(inv, 'analysis_started', {}, now);
    },
  },
  {
    id: MOCK_IDS.omar, // shares a session
    apply(inv, now) {
      const s = { sessionId: 'd8b2f417', projectCwd: '/Users/[USER]/interview/alerting', receivedAt: now, uploadCount: 1, prompts: 19, subagents: 0, findings: 1, pathFlags: 0 };
      inv.sessions.push(s);
      pushEvent(inv, 'upload_stored', { sessionId: s.sessionId, parentSessionId: null, lines: 340, findings: 1, pathFlags: 0, uploadCount: 1 }, now);
    },
  },
  {
    id: MOCK_IDS.riley, // submits; the report is queued
    apply(inv, now) {
      inv.status = 'completed';
      inv.completedAt = now;
      inv.reportRow = { status: 'queued', report: null, error: null, model: null, rubricVersion: 'v2-draft', updatedAt: now };
      pushEvent(inv, 'submitted', { sessions: inv.sessions.length }, now);
      pushEvent(inv, 'analysis_queued', {}, now);
    },
  },
  {
    id: MOCK_IDS.henrik, // accepts the terms
    apply(inv, now) {
      inv.status = 'accepted';
      inv.acceptedAt = now;
      inv.consents.push({ termsVersion: 'v1', acceptedAt: now, pluginVersion: '0.1.0', ip: '198.51.100.7' });
      pushEvent(inv, 'terms_accepted', { termsVersion: 'v1', pluginVersion: '0.1.0' }, now);
    },
  },
];

let stepsApplied = 0;
const retriedAt = new Map<string, number>(); // inviteId -> when the retry was queued

function finishReport(inv: MockInvite, now: string) {
  if (!inv.reportRow) return;
  if (!inv.pendingReport) return;
  const report = { ...inv.pendingReport, generatedAt: now };
  inv.reportRow = { status: 'done', report, error: null, model: report.model, rubricVersion: report.rubricVersion, updatedAt: now };
  pushEvent(inv, 'analysis_done', { model: report.model }, now);
}

function tick() {
  const now = Date.now();
  const due = Math.min(TICKER_STEPS.length, Math.floor((now - LOADED_AT) / TICK_MS));
  while (stepsApplied < due) {
    const step = TICKER_STEPS[stepsApplied++];
    const inv = findInvite(step.id);
    if (inv && inv.status !== 'revoked' && inv.status !== 'expired') step.apply(inv, new Date(LOADED_AT + stepsApplied * TICK_MS).toISOString());
  }
  for (const [id, at] of retriedAt) {
    const inv = findInvite(id);
    const row = inv?.reportRow;
    if (!inv || !row) {
      retriedAt.delete(id);
      continue;
    }
    if (row.status === 'queued' && now - at > RETRY_START_MS) {
      const startedAt = new Date(at + RETRY_START_MS).toISOString();
      inv.reportRow = { ...row, status: 'running', updatedAt: startedAt };
      pushEvent(inv, 'analysis_started', {}, startedAt);
    }
    if (inv.reportRow?.status === 'running' && now - at > RETRY_DONE_MS && inv.pendingReport) {
      finishReport(inv, new Date(at + RETRY_DONE_MS).toISOString());
      retriedAt.delete(id);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------------------------

function toRow(inv: MockInvite): InviteRow {
  const row = inv.reportRow;
  let report: InviteRow['report'] = null;
  if (row) {
    report = { status: row.status };
    if (row.status === 'done' && row.report) {
      report.secretHygiene = row.report.secretHygiene;
      report.isolation = row.report.isolation;
      // Only the campaign's dimensions count toward the overall (all of them without a campaign).
      const dimensions = inv.campaignId ? findCampaign(inv.campaignId)?.dimensions : undefined;
      report.overall = overallScore(row.report.evaluation.scores, dimensions) ?? undefined;
    }
  }
  return {
    id: inv.id,
    code: inv.code,
    candidateEmail: inv.candidateEmail,
    candidateName: inv.candidateName,
    role: inv.role,
    status: inv.status,
    createdAt: inv.createdAt,
    expiresAt: inv.expiresAt,
    completedAt: inv.completedAt,
    revokedAt: inv.revokedAt,
    openedAt: inv.openedAt,
    acceptedAt: inv.acceptedAt,
    sessions: inv.sessions.length,
    lastActivityAt: lastActivityAt(inv),
    report,
    campaignId: inv.campaignId,
    decision: inv.decision,
    decidedAt: inv.decidedAt,
    lastEmailedAt: lastEmailedAt.get(inv.id) ?? null,
  };
}

// GET /admin/invites: newest first.
export async function listInvites(): Promise<InviteRow[]> {
  await delay();
  tick();
  return clone(INVITES.map(toRow).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
}

// GET /admin/invites/:id (null for an unknown id; the backend answers 404)
export async function getInvite(id: string): Promise<InviteDetail | null> {
  await delay();
  tick();
  const inv = findInvite(id);
  if (!inv) return null;
  // Spread the row, then overwrite its session count and report summary with the detail shapes.
  return clone({
    ...toRow(inv),
    consents: inv.consents,
    sessions: inv.sessions,
    report: inv.reportRow ? { status: inv.reportRow.status } : null,
  });
}

// GET /admin/invites/:id/events: oldest first.
export async function listInviteEvents(id: string): Promise<ActivityEvent[]> {
  await delay();
  tick();
  const inv = findInvite(id);
  if (!inv) return [];
  return clone([...inv.events].sort((a, b) => Number(a.id) - Number(b.id)) as ActivityEvent[]);
}

// GET /admin/events?limit&beforeId: newest first. beforeId = the oldest id already shown.
export async function listEvents({ limit = 50, beforeId }: { limit?: number; beforeId?: string }): Promise<FeedEvent[]> {
  await delay();
  tick();
  const all: FeedEvent[] = INVITES.flatMap((inv) =>
    inv.events.map((e) => ({ ...(e as ActivityEvent), invite: { id: inv.id, candidateEmail: inv.candidateEmail, role: inv.role } })),
  );
  return clone(
    all
      .filter((e) => !beforeId || Number(e.id) < Number(beforeId))
      .sort((a, b) => Number(b.id) - Number(a.id))
      .slice(0, Math.min(Math.max(limit, 1), 200)),
  );
}

// GET /admin/reports/:inviteId (null before the candidate submits; the backend answers 404)
export async function getReport(inviteId: string): Promise<ReportRow | null> {
  await delay();
  tick();
  const inv = findInvite(inviteId);
  return inv?.reportRow ? clone(inv.reportRow) : null;
}

// A new unique code: INV- + 4 + - + 4 from A–Z without I and O, and digits 2–9.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newInviteCode() {
  const part = () => Array.from({ length: 4 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');
  let code: string;
  do code = `INV-${part()}-${part()}`;
  while (INVITES.some((inv) => inv.code === code));
  return code;
}

function newId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r % 4) + 8).toString(16);
  });
}

// "jane.doe@example.com" -> "Jane Doe"
const nameFromEmail = (email: string) =>
  email
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// When each invite's email was last "sent" (the mock sends nothing), for the 2-minute resend wait.
const lastEmailedAt = new Map<string, string>();

// A new pending invite with a fresh code, at the front of the list. Shared by the dashboard and the
// careers-page link.
function addInvite(fields: { email: string; role: string; campaignId?: string; createdVia?: Record<string, unknown> }): MockInvite {
  const now = nowIso();
  const inv = makeInvite({
    id: newId(),
    code: newInviteCode(),
    candidateEmail: fields.email,
    candidateName: nameFromEmail(fields.email),
    role: fields.role,
    status: 'pending',
    createdAt: now,
    events: [],
    campaignId: fields.campaignId,
  });
  pushEvent(inv, 'invite_created', fields.createdVia ?? { role: fields.role }, now);
  INVITES.unshift(inv);
  if (fields.email) lastEmailedAt.set(inv.id, now);
  return inv;
}

// POST /admin/invites, once per email. 400 for an invalid email or a missing role; 404 for an unknown
// campaign, 409 for a closed one.
export async function createInvites(input: { emails: string[]; role: string; campaignId?: string }): Promise<CreatedInvite[]> {
  await delay();
  tick();
  const role = input.role.trim();
  const emails = [...new Set(input.emails.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  if (!role) throw new ApiError(400, 'Enter the role.');
  if (emails.length === 0) throw new ApiError(400, 'Enter at least one email address.');
  const bad = emails.find((e) => !EMAIL_PATTERN.test(e));
  if (bad) throw new ApiError(400, `${bad} isn't a valid email address.`);
  const campaign = input.campaignId ? findCampaign(input.campaignId) : undefined;
  if (input.campaignId && !campaign) throw new ApiError(404, 'That campaign wasn’t found.');
  if (campaign?.status === 'closed') throw new ApiError(409, 'That campaign is closed. Reopen it to invite candidates.');

  // Every invite here has an address, so the backend would email them all (the mock sends nothing).
  const created = emails.map((email) => addInvite({ email, role, campaignId: input.campaignId }));
  return clone(created.map((inv) => ({ ...toRow(inv), emailed: Boolean(inv.candidateEmail) })));
}

// POST /admin/invites/:id/revoke. Revoking twice returns the same answer; 404 unknown, 409 completed.
export async function revokeInvite(id: string): Promise<{ ok: true; status: 'revoked'; revokedAt: string }> {
  await delay();
  tick();
  const inv = findInvite(id);
  if (!inv) throw new ApiError(404, 'No candidate with this id.');
  if (inv.status === 'completed') throw new ApiError(409, "Submitted sessions can't be revoked.");
  if (inv.status !== 'revoked' || !inv.revokedAt) {
    inv.status = 'revoked';
    inv.revokedAt = nowIso();
    pushEvent(inv, 'invite_revoked', {}, inv.revokedAt);
  }
  return { ok: true, status: 'revoked', revokedAt: inv.revokedAt };
}

// POST /admin/reports/:inviteId/retry. Allowed by canRetryReport(); 404 without a report, 409 otherwise.
export async function retryReport(inviteId: string): Promise<{ ok: true; status: 'queued' }> {
  await delay();
  tick();
  const inv = findInvite(inviteId);
  if (!inv?.reportRow) throw new ApiError(404, 'There is no report for this candidate yet.');
  if (!canRetryReport(inv.reportRow)) throw new ApiError(409, "This evaluation can't be restarted right now.");
  const now = nowIso();
  inv.reportRow = { ...inv.reportRow, status: 'queued', report: null, error: null, model: null, updatedAt: now };
  pushEvent(inv, 'analysis_queued', { retry: true }, now);
  retriedAt.set(inv.id, Date.now());
  return { ok: true, status: 'queued' };
}

// POST /admin/invites/:id/decision. Only once the candidate has submitted, and only once (409 otherwise).
// The backend emails the candidate when there's an address; the mock sends nothing but answers the same.
export async function decideInvite(id: string, decision: Decision): Promise<DecisionResult> {
  await delay();
  tick();
  const inv = findInvite(id);
  if (!inv) throw new ApiError(404, 'No candidate with this id.');
  if (inv.decision) throw new ApiError(409, 'A decision was already made for this candidate.');
  if (inv.status !== 'completed') throw new ApiError(409, 'A decision can be made once the candidate has submitted.');
  const now = nowIso();
  inv.decision = decision;
  inv.decidedAt = now;
  pushEvent(inv, 'decision_made', { decision }, now);
  return { ok: true, decision, decidedAt: now, emailed: Boolean(inv.candidateEmail) };
}

// GET /v0/invites/:code/status (public): what the candidate sees on /status. null for an unknown code
// (the backend answers 404). Never scores or names.
export async function getCandidateStatus(code: string): Promise<CandidateStatus | null> {
  await delay();
  tick();
  const inv = findInviteByCode(code.trim().toUpperCase());
  if (!inv) return null;
  const expired = inv.status === 'expired' || (inv.status !== 'completed' && Date.parse(inv.expiresAt) < Date.now());
  let state: CandidateStatus['state'] = 'not_started';
  if (inv.status === 'revoked') state = 'revoked';
  else if (inv.decision === 'accepted') state = 'accepted';
  else if (inv.decision === 'rejected') state = 'not_selected';
  else if (inv.status === 'completed') state = 'in_review';
  else if (expired) state = 'expired';
  return { role: inv.role || null, company: ME.company || null, state };
}

// POST /admin/invites/:id/resend: "emails" the invite again (the mock sends nothing) and adds an
// invite_resent event. 409 once the invite is closed or without an address; 429 within 2 minutes of the
// last email (creating the invite counts).
export async function resendInvite(id: string): Promise<{ ok: true }> {
  await delay();
  tick();
  const inv = findInvite(id);
  if (!inv) throw new ApiError(404, 'No candidate with this id.');
  const closed: Record<string, string> = {
    completed: 'This candidate has already submitted.',
    revoked: 'This invite was revoked.',
    expired: 'This invite has expired.',
  };
  const expired = Date.parse(inv.expiresAt) < Date.now();
  if (closed[inv.status] || expired) throw new ApiError(409, closed[inv.status] ?? closed.expired);
  if (!inv.candidateEmail) throw new ApiError(409, 'This invite has no email address.');
  const wait = resendWaitSeconds(lastEmailedAt.get(inv.id) ?? null);
  if (wait > 0) throw new ApiError(429, resendWaitText(wait));
  const now = nowIso();
  lastEmailedAt.set(inv.id, now);
  pushEvent(inv, 'invite_resent', {}, now);
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------
// The careers-page link (/start?c=<id>), public
// ---------------------------------------------------------------------------------------------

// GET /v0/campaigns/:id: null for an unknown id (the backend answers 404). The company is the demo account's.
export async function getPublicCampaign(id: string): Promise<PublicCampaign | null> {
  await delay();
  const c = findCampaign(id);
  if (!c) return null;
  return { role: c.role, company: ME.company || null, candidateText: c.candidateText, open: c.status === 'open' };
}

// POST /v0/campaigns/:id/apply, as the backend decides it from the latest invite for that email in the
// campaign: none → a new invite (event invite_created { via: 'apply' }); open → alreadyInvited, the same code
// "re-sent" (invite_resent { via: 'apply' }) unless within the 2-minute wait (retryAfterSeconds);
// completed, expired or revoked → alreadyUsed, nothing sent. 400 bad email, 404 unknown campaign, 409 closed.
// The mock sends no email and has no rate limits.
export async function applyToCampaign(id: string, email: string): Promise<ApplyResult> {
  await delay();
  tick();
  const address = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(address)) throw new ApiError(400, 'Enter a valid email address.');
  const c = findCampaign(id);
  if (!c) throw new ApiError(404, 'No campaign with this id.');
  if (c.status !== 'open') throw new ApiError(409, 'This campaign is closed.');
  // New invites go to the front of INVITES, so find() gives the latest one.
  const latest = INVITES.find((inv) => inv.campaignId === c.id && inv.candidateEmail?.toLowerCase() === address);
  if (!latest) {
    addInvite({ email: address, role: c.role, campaignId: c.id, createdVia: { via: 'apply' } });
    return { ok: true, alreadyInvited: false, alreadyUsed: false };
  }
  const open = (latest.status === 'pending' || latest.status === 'accepted') && Date.parse(latest.expiresAt) > Date.now();
  if (!open) return { ok: true, alreadyInvited: false, alreadyUsed: true };
  const wait = resendWaitSeconds(lastEmailedAt.get(latest.id) ?? null);
  if (wait > 0) return { ok: true, alreadyInvited: true, alreadyUsed: false, retryAfterSeconds: wait };
  const now = nowIso();
  lastEmailedAt.set(latest.id, now);
  pushEvent(latest, 'invite_resent', { via: 'apply' }, now);
  return { ok: true, alreadyInvited: true, alreadyUsed: false };
}

// ---------------------------------------------------------------------------------------------
// The account and its campaigns
// ---------------------------------------------------------------------------------------------

// GET /admin/me: the demo account.
export async function getMe(): Promise<User> {
  await delay();
  return clone(ME);
}

// PATCH /admin/me: changes the demo account's settings until the page reloads. 400 for a field that breaks
// the rules in src/lib/account.ts.
export async function updateMe(update: AccountUpdate): Promise<User> {
  await delay();
  const problem = checkAccountUpdate(update);
  if (problem) throw new ApiError(400, problem);
  if (update.name !== undefined) ME.name = update.name.trim();
  if (update.company !== undefined) ME.company = update.company.trim();
  if (update.website !== undefined) ME.website = update.website?.trim() || null;
  if (update.replyTo !== undefined) ME.replyTo = update.replyTo?.trim().toLowerCase() || null;
  if (update.inviteTtlDays !== undefined) ME.inviteTtlDays = update.inviteTtlDays;
  if (update.roles !== undefined) ME.roles = cleanRoles(update.roles);
  return clone(ME);
}

// The stored campaign plus what follows from its invites: the link, when the rubric locked (the first
// submission) and the counts.
function toCampaign(c: MockCampaign): Campaign {
  const rows = INVITES.filter((inv) => inv.campaignId === c.id).map(toRow);
  const submitted = rows.filter((r) => r.status === 'completed');
  const firstSubmission = submitted.map((r) => r.completedAt).filter((at): at is string => Boolean(at)).sort()[0];
  return {
    ...c,
    link: `/start?c=${c.id}`,
    lockedAt: firstSubmission ?? null,
    counts: {
      applied: rows.length,
      submitted: submitted.length,
      reportsReady: rows.filter((r) => r.report?.status === 'done').length,
      flagged: rows.filter(isFlagged).length,
    },
  };
}

// GET /admin/campaigns: newest first.
export async function listCampaigns(): Promise<Campaign[]> {
  await delay();
  tick();
  return clone(CAMPAIGNS.map(toCampaign).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
}

// GET /admin/campaigns/:id (null for an unknown id)
export async function getCampaign(id: string): Promise<Campaign | null> {
  await delay();
  tick();
  const c = findCampaign(id);
  return c ? clone(toCampaign(c)) : null;
}

// POST /admin/campaigns. 400 without a name or role, or with fewer than MIN_CAMPAIGN_DIMENSIONS dimensions.
export async function createCampaign(input: NewCampaign): Promise<Campaign> {
  await delay();
  tick();
  const name = input.name.trim();
  const role = input.role.trim();
  // Known ids only, kept in rubric order.
  const dimensions = chosenDimensions(input.dimensions).map((d) => d.id);
  if (!name) throw new ApiError(400, 'Enter a name for the campaign.');
  if (!role) throw new ApiError(400, 'Enter the role.');
  if (dimensions.length < MIN_CAMPAIGN_DIMENSIONS) throw new ApiError(400, `Choose at least ${MIN_CAMPAIGN_DIMENSIONS} dimensions.`);
  const campaign: MockCampaign = { id: newId(), name, role, candidateText: input.candidateText.trim(), dimensions, status: 'open', createdAt: nowIso(), access: 'owner' };
  CAMPAIGNS.unshift(campaign);
  return clone(toCampaign(campaign));
}

// POST /admin/campaigns/:id/status. Closing keeps the candidates and reports; 404 for an unknown id,
// 403 for a viewer.
export async function setCampaignStatus(id: string, status: CampaignStatus): Promise<Campaign> {
  await delay();
  tick();
  const c = findCampaign(id);
  if (!c) throw new ApiError(404, 'No campaign with this id.');
  if (c.access !== 'owner') throw new ApiError(403, 'Only the campaign’s owner can open or close it.');
  c.status = status;
  return clone(toCampaign(c));
}

// POST /admin/campaigns/:id/share. The backend emails a share link; the mock sends nothing.
// 400 for an invalid email, 404 for an unknown id, 403 for a viewer.
export async function shareCampaign(id: string, email: string): Promise<{ ok: true }> {
  await delay();
  const c = findCampaign(id);
  if (!c) throw new ApiError(404, 'No campaign with this id.');
  if (c.access !== 'owner') throw new ApiError(403, 'Only the campaign’s owner can share it.');
  if (!EMAIL_PATTERN.test(email.trim())) throw new ApiError(400, 'Enter a valid email address.');
  return { ok: true };
}

// POST /admin/shares/accept. The mock has no share tokens: any token opens the campaign shared with
// the demo account, so the /share/accept page can be tried.
export async function acceptShare(token: string): Promise<{ campaignId: string }> {
  await delay();
  const shared = CAMPAIGNS.find((c) => c.access === 'viewer') ?? CAMPAIGNS[0];
  if (!token.trim() || !shared) throw new ApiError(400, 'This share link isn’t valid.');
  return { campaignId: shared.id };
}
