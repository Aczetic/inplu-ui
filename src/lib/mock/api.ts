// The in-memory mock behind src/lib/api.ts. Same function names, arguments and return shapes as the
// backend admin API (spec §7.2, §7.3, §10.5). Data lives in ./data.ts; changes (new invites, revokes,
// retries, campaigns, shares, decisions, settings) last until the module reloads. There is no sign-in with the mock: every
// call acts for one demo account (ME in ./data.ts).

import { canAdminCampaign, canDeleteCampaign, canDeleteInvite, canEditCampaign, checkAccountUpdate, checkInvitees, checkPersonName, cleanInvitees, cleanRoles } from '../account';
import { checkLimits, closedReason, seatsTaken } from '../campaign';
import { chosenDimensions, MIN_CAMPAIGN_DIMENSIONS, reportOverall } from '../rubric';
import { canRetryReport, isFlagged, resendWaitSeconds } from '../stage';
import { INVITE_CLOSED_TEXT, resendWaitText } from '../wording';
import type {
  AccountUpdate,
  ActivityEvent,
  ApplyResult,
  Campaign,
  CampaignLimitsUpdate,
  CampaignStatus,
  CandidateStatus,
  ClosedReason,
  CreatedInvite,
  Decision,
  DecisionResult,
  FeedEvent,
  InviteDetail,
  InviteRow,
  NewCampaign,
  PublicCampaign,
  PublicInvite,
  ReportRow,
  ShareRole,
  User,
} from '../types';
import { CAMPAIGNS, INVITES, LOADED_AT, ME, MOCK_IDS, findCampaign, findInvite, findInviteByCode, makeInvite, pushEvent, type MockCampaign, type MockInvite } from './data';

// Errors carry the HTTP status, like a real fetch wrapper would, and for a 409 from apply or POST /admin/invites
// the reason the campaign takes no new candidates (src/lib/campaign.ts).
export class ApiError extends Error {
  status: number;
  reason: ClosedReason | null;
  constructor(status: number, message: string, reason: ClosedReason | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.reason = reason;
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
      report.overall = reportOverall(row.report, dimensions) ?? undefined;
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
    inv.events.map((e) => ({ ...(e as ActivityEvent), invite: { id: inv.id, candidateEmail: inv.candidateEmail, candidateName: inv.candidateName, role: inv.role } })),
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

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// When each invite's email was last "sent" (the mock sends nothing), for the 2-minute resend wait.
const lastEmailedAt = new Map<string, string>();

// A new pending invite with a fresh code, at the front of the list. Shared by the dashboard and the
// careers-page link.
function addInvite(fields: { email: string; name?: string; role: string; campaignId?: string; createdVia?: Record<string, unknown> }): MockInvite {
  const now = nowIso();
  const inv = makeInvite({
    id: newId(),
    code: newInviteCode(),
    candidateEmail: fields.email,
    candidateName: fields.name || null,
    role: fields.role,
    status: 'pending',
    createdAt: now,
    events: [],
    campaignId: fields.campaignId,
  });
  // In a campaign with an end date, the invite expires by then at the latest, like the backend.
  const campaignEnd = fields.campaignId ? findCampaign(fields.campaignId)?.expiresAt : null;
  if (campaignEnd && campaignEnd < inv.expiresAt) inv.expiresAt = campaignEnd;
  pushEvent(inv, 'invite_created', fields.createdVia ?? { role: fields.role }, now);
  INVITES.unshift(inv);
  if (fields.email) lastEmailedAt.set(inv.id, now);
  return inv;
}

// Editors and above may change a campaign's invites (create, revoke, resend, retry, decide); 403 otherwise.
// Invites outside a campaign belong to the demo account.
function requireEditor(campaignId: string | undefined) {
  const campaign = campaignId ? findCampaign(campaignId) : undefined;
  if (campaign && !canEditCampaign(campaign.access)) throw new ApiError(403, 'Your role in this campaign doesn’t allow that. Ask its owner or an admin.');
}

// Why a stored campaign takes no new candidates right now (src/lib/campaign.ts), or null.
const reasonFor = (c: MockCampaign) => closedReason(toCampaign(c));

// POST /admin/invites, once per candidate (with candidateName when given). 400 for an invalid email or name
// or a missing role; 404 for an unknown campaign, 403 for a viewer, 409 { reason } when the campaign takes no
// new candidates: closed, past its end date, or full. Like the backend (one request per candidate), invites
// before the one that didn't fit are kept, and the message says so.
export async function createInvites(input: { invitees: { email: string; name?: string }[]; role: string; campaignId?: string }): Promise<CreatedInvite[]> {
  await delay();
  tick();
  const role = input.role.trim();
  const invitees = cleanInvitees(input.invitees);
  if (!role) throw new ApiError(400, 'Enter the role.');
  const problem = checkInvitees(invitees);
  if (problem) throw new ApiError(400, problem);
  const campaign = input.campaignId ? findCampaign(input.campaignId) : undefined;
  if (input.campaignId && !campaign) throw new ApiError(404, 'That campaign wasn’t found.');
  requireEditor(input.campaignId);

  // Every invite here has an address, so the backend would email them all (the mock sends nothing).
  const created: MockInvite[] = [];
  for (const { email, name } of invitees) {
    const reason = campaign ? reasonFor(campaign) : null;
    if (reason) {
      const done = created.length ? `${created.length} of ${invitees.length} invites were created. The invite for ${email} failed: ` : '';
      throw new ApiError(409, done + INVITE_CLOSED_TEXT[reason], reason);
    }
    created.push(addInvite({ email, name, role, campaignId: input.campaignId }));
  }
  return clone(created.map((inv) => ({ ...toRow(inv), emailed: Boolean(inv.candidateEmail) })));
}

// POST /admin/invites/:id/revoke. Revoking twice returns the same answer; 404 unknown, 409 completed.
export async function revokeInvite(id: string): Promise<{ ok: true; status: 'revoked'; revokedAt: string }> {
  await delay();
  tick();
  const inv = findInvite(id);
  if (!inv) throw new ApiError(404, 'No candidate with this id.');
  requireEditor(inv.campaignId);
  if (inv.status === 'completed') throw new ApiError(409, "Submitted sessions can't be revoked.");
  if (inv.status !== 'revoked' || !inv.revokedAt) {
    inv.status = 'revoked';
    inv.revokedAt = nowIso();
    pushEvent(inv, 'invite_revoked', {}, inv.revokedAt);
  }
  return { ok: true, status: 'revoked', revokedAt: inv.revokedAt };
}

// DELETE /admin/invites/:id: removes the invite with its sessions, report and timeline (they all live on it here).
// 404 unknown, 403 unless the account owns its campaign.
export async function deleteInvite(id: string): Promise<{ ok: true }> {
  await delay();
  tick();
  const index = INVITES.findIndex((inv) => inv.id === id);
  if (index < 0) throw new ApiError(404, 'This candidate wasn’t found. They may already have been deleted.');
  if (!canDeleteInvite(INVITES[index].campaignId, CAMPAIGNS)) throw new ApiError(403, 'Only the campaign’s owner or an admin can delete candidates.');
  INVITES.splice(index, 1);
  lastEmailedAt.delete(id);
  retriedAt.delete(id);
  return { ok: true };
}

// POST /admin/reports/:inviteId/retry. Allowed by canRetryReport(); 404 without a report, 409 otherwise.
export async function retryReport(inviteId: string): Promise<{ ok: true; status: 'queued' }> {
  await delay();
  tick();
  const inv = findInvite(inviteId);
  if (!inv?.reportRow) throw new ApiError(404, 'There is no report for this candidate yet.');
  requireEditor(inv.campaignId);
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
  requireEditor(inv.campaignId);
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
  requireEditor(inv.campaignId);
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
  const reason = reasonFor(c);
  return { role: c.role, company: ME.company || null, candidateText: c.candidateText, open: reason === null, reason };
}

// POST /v0/campaigns/:id/apply, as the backend decides it from the latest invite for that email in the
// campaign: none → a new invite (event invite_created { via: 'apply' }); open → alreadyInvited, the same code
// "re-sent" (invite_resent { via: 'apply' }) unless within the 2-minute wait (retryAfterSeconds);
// completed, expired or revoked → alreadyUsed, nothing sent. An existing invite keeps its name unless it had
// none. 400 bad name or email, 404 unknown campaign, 409 { reason } when the campaign takes no new candidates
// (closed, past its end date or full; checked before the address is looked up, so an address that already has an
// invite gets the same answer). The mock sends no email and has no rate limits.
export async function applyToCampaign(id: string, candidate: { name: string; email: string }): Promise<ApplyResult> {
  await delay();
  tick();
  const name = candidate.name.trim();
  const address = candidate.email.trim().toLowerCase();
  const nameProblem = checkPersonName(name);
  if (nameProblem) throw new ApiError(400, nameProblem);
  if (!EMAIL_PATTERN.test(address)) throw new ApiError(400, 'Enter a valid email address.');
  const c = findCampaign(id);
  if (!c) throw new ApiError(404, 'No campaign with this id.');
  const reason = reasonFor(c);
  if (reason) throw new ApiError(409, 'This campaign takes no new candidates.', reason);
  // New invites go to the front of INVITES, so find() gives the latest one.
  const latest = INVITES.find((inv) => inv.campaignId === c.id && inv.candidateEmail?.toLowerCase() === address);
  if (!latest) {
    addInvite({ email: address, name, role: c.role, campaignId: c.id, createdVia: { via: 'apply' } });
    return { ok: true, alreadyInvited: false, alreadyUsed: false };
  }
  if (!latest.candidateName) latest.candidateName = name;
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
// The downloads page (/start/claude-code?code=), public
// ---------------------------------------------------------------------------------------------

// GET /v0/invites/:code: the role, the name (null until given) and the status. null for an unknown code.
export async function getPublicInvite(code: string): Promise<PublicInvite | null> {
  await delay();
  tick();
  const inv = findInviteByCode(code.trim().toUpperCase());
  if (!inv) return null;
  return { role: inv.role || null, candidateName: inv.candidateName, status: inv.status };
}

// POST /v0/invites/:code/name: sets the name, or changes it, while the invite is open. 400 bad name, 404 unknown
// code, 409 completed, expired or revoked.
export async function setCandidateName(code: string, name: string): Promise<{ ok: true }> {
  await delay();
  tick();
  const problem = checkPersonName(name);
  if (problem) throw new ApiError(400, problem);
  const inv = findInviteByCode(code.trim().toUpperCase());
  if (!inv) throw new ApiError(404, 'No invite with this code.');
  if (inv.status === 'completed' || inv.status === 'expired' || inv.status === 'revoked') throw new ApiError(409, 'This invite is closed.');
  inv.candidateName = name.trim();
  return { ok: true };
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

// The stored campaign plus what follows from its invites and the clock: the link, when the rubric locked (the
// first submission), the counts, and whether it is past its end date or full (src/lib/campaign.ts).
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
      processing: rows.filter((r) => r.report?.status === 'queued' || r.report?.status === 'running').length,
      submitted: submitted.length,
      reportsReady: rows.filter((r) => r.report?.status === 'done').length,
      flagged: rows.filter(isFlagged).length,
    },
    expired: c.expiresAt !== null && Date.parse(c.expiresAt) <= Date.now(),
    full: c.maxCandidates !== null && seatsTaken(rows) >= c.maxCandidates,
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

// POST /admin/campaigns. 400 without a name or role, with fewer than MIN_CAMPAIGN_DIMENSIONS dimensions, or with
// an end date that isn't in the future or a limit outside 1–100000.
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
  const limits = { expiresAt: input.expiresAt ?? null, maxCandidates: input.maxCandidates ?? null };
  const problem = checkLimits(limits);
  if (problem) throw new ApiError(400, problem);
  const campaign: MockCampaign = {
    id: newId(),
    name,
    role,
    candidateText: input.candidateText.trim(),
    dimensions,
    status: 'open',
    createdAt: nowIso(),
    access: 'owner',
    expiresAt: limits.expiresAt && new Date(limits.expiresAt).toISOString(),
    maxCandidates: limits.maxCandidates,
  };
  CAMPAIGNS.unshift(campaign);
  return clone(toCampaign(campaign));
}

// POST /admin/campaigns/:id/status. Closing ("Expired" in the app) keeps the candidates and reports; 404 for an
// unknown id, 403 below admin.
export async function setCampaignStatus(id: string, status: CampaignStatus): Promise<Campaign> {
  await delay();
  tick();
  const c = findCampaign(id);
  if (!c) throw new ApiError(404, 'No campaign with this id.');
  if (!canAdminCampaign(c.access)) throw new ApiError(403, 'Only the campaign’s owner or an admin can expire or reopen it.');
  c.status = status;
  return clone(toCampaign(c));
}

// PATCH /admin/campaigns/:id { expiresAt?, maxCandidates? }: fields left out keep their value, null clears. 404
// unknown id, 403 below admin, 400 for an end date that isn't in the future or a limit outside 1–100000. A limit
// below the current candidates is allowed: the campaign is then full. Invites already sent keep their expiry.
export async function updateCampaignLimits(id: string, update: CampaignLimitsUpdate): Promise<Campaign> {
  await delay();
  tick();
  const c = findCampaign(id);
  if (!c) throw new ApiError(404, 'No campaign with this id.');
  if (!canAdminCampaign(c.access)) throw new ApiError(403, 'Only the campaign’s owner or an admin can change its end date or limit.');
  const problem = checkLimits(update);
  if (problem) throw new ApiError(400, problem);
  if (update.expiresAt !== undefined) c.expiresAt = update.expiresAt && new Date(update.expiresAt).toISOString();
  if (update.maxCandidates !== undefined) c.maxCandidates = update.maxCandidates;
  return clone(toCampaign(c));
}

// DELETE /admin/campaigns/:id: removes the campaign and its invites (with their sessions, reports and timelines,
// which live on them here). 404 unknown, 403 unless the account owns it.
export async function deleteCampaign(id: string): Promise<{ ok: true }> {
  await delay();
  tick();
  const c = findCampaign(id);
  if (!c) throw new ApiError(404, 'This campaign wasn’t found. It may already have been deleted.');
  if (!canDeleteCampaign(c.access)) throw new ApiError(403, 'Only the campaign’s owner or an admin can delete it.');
  for (let i = INVITES.length - 1; i >= 0; i--) {
    if (INVITES[i].campaignId !== id) continue;
    lastEmailedAt.delete(INVITES[i].id);
    retriedAt.delete(INVITES[i].id);
    INVITES.splice(i, 1);
  }
  CAMPAIGNS.splice(CAMPAIGNS.indexOf(c), 1);
  return { ok: true };
}

// POST /admin/campaigns/:id/share { email, role }. The backend emails a share link; the mock sends nothing.
// 400 for an invalid email or role, 404 for an unknown id, 403 below admin.
export async function shareCampaign(id: string, email: string, role: ShareRole): Promise<{ ok: true }> {
  await delay();
  const c = findCampaign(id);
  if (!c) throw new ApiError(404, 'No campaign with this id.');
  if (!canAdminCampaign(c.access)) throw new ApiError(403, 'Only the campaign’s owner or an admin can invite team members.');
  if (!EMAIL_PATTERN.test(email.trim())) throw new ApiError(400, 'Enter a valid email address.');
  if (!['viewer', 'editor', 'admin'].includes(role)) throw new ApiError(400, 'Choose Viewer, Editor or Admin.');
  return { ok: true };
}

// POST /admin/shares/accept. The mock has no share tokens: any token opens the campaign shared with
// the demo account, so the /share/accept page can be tried.
export async function acceptShare(token: string): Promise<{ campaignId: string }> {
  await delay();
  const shared = CAMPAIGNS.find((c) => c.access !== 'owner') ?? CAMPAIGNS[0];
  if (!token.trim() || !shared) throw new ApiError(400, 'This share link isn’t valid.');
  return { campaignId: shared.id };
}
