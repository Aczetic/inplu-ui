// The in-memory mock behind src/lib/api.ts. Same function names, arguments and return shapes as the
// backend admin API (spec §7.2, §7.3, §10.5). Data lives in ./data.ts; changes (new invites, revokes,
// retries, campaigns, shares, decisions, settings) last until the module reloads. There is no sign-in with the mock: every
// call acts for one demo account (ME in ./data.ts).

import { canAdminCampaign, canDeleteCampaign, canDeleteInvite, canEditCampaign, checkAccountUpdate, checkInvitees, checkPersonName, cleanInvitees, cleanRoles } from '../account';
import { checkAiFilterQuery } from '../ai-filter';
import { checkChatMessage } from '../report-chat';
import { checkLimits, closedReason, seatsTaken } from '../campaign';
import { checkDimension, checkEnhanceDraft, checkNewDimension, checkPicks, checkWeight, cleanDimension, DEFAULT_WEIGHT, DIMENSION_NAME_MAX, MAX_CAMPAIGN_DIMENSIONS, MAX_LIBRARY_DIMENSIONS } from '../dimensions';
import { chosenDimensions, DIMENSIONS, MIN_CAMPAIGN_DIMENSIONS, reportOverall } from '../rubric';
import { canRetryReport, isFlagged, resendWaitSeconds } from '../stage';
import { enhanceWaitText, INVITE_CLOSED_TEXT, resendWaitText } from '../wording';
import type {
  AccountUpdate,
  ActivityEvent,
  AiFilterResult,
  ApplyResult,
  Campaign,
  CampaignDimension,
  CampaignLimitsUpdate,
  CampaignStatus,
  CandidateStatus,
  ChatMessage,
  ClosedReason,
  CreatedInvite,
  Decision,
  DecisionResult,
  DimensionFromLibrary,
  DimensionWeightUpdate,
  EnhancedDimension,
  FeedEvent,
  InviteDetail,
  InviteRow,
  BuiltinDimensionUpdate,
  LibraryDimension,
  LibraryDimensionUpdate,
  NewCampaign,
  NewLibraryDimension,
  PublicCampaign,
  PublicInvite,
  ReportRow,
  ShareRole,
  User,
} from '../types';
import { BUILTIN_EDITS, CAMPAIGNS, INVITES, LIBRARY, LOADED_AT, ME, MOCK_IDS, findCampaign, findInvite, findInviteByCode, makeInvite, pushEvent, type MockCampaign, type MockInvite } from './data';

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
  // Like the backend, a newly written report keeps the rubric it was scored with: its campaign's dimensions now.
  const campaign = inv.campaignId ? findCampaign(inv.campaignId) : undefined;
  const rubric = campaign ? dimensionsOf(campaign).map((d) => ({ key: d.key, name: d.name, weight: d.weight, builtin: d.builtin })) : inv.pendingReport.rubric;
  const report = { ...inv.pendingReport, rubric, generatedAt: now };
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
  // Like the backend: the campaign's company (the owner's; the demo account here) and message, null outside one.
  const campaign = inv.campaignId ? findCampaign(inv.campaignId) : undefined;
  return {
    role: inv.role || null,
    candidateName: inv.candidateName,
    status: inv.status,
    company: campaign ? ME.company || null : null,
    candidateText: campaign?.candidateText || null,
  };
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

// POST /admin/campaigns. 400 without a name or role, with picks outside 3–20, twice the same key, a key that isn't a
// built-in or in the library, a weight off the choices (src/lib/dimensions.ts), or an end date that isn't in the
// future or a limit outside 1–100000. Each pick is copied into the campaign's rubric with its weight, in the order sent.
export async function createCampaign(input: NewCampaign): Promise<Campaign> {
  await delay();
  tick();
  const name = input.name.trim();
  const role = input.role.trim();
  if (!name) throw new ApiError(400, 'Enter a name for the campaign.');
  if (!role) throw new ApiError(400, 'Enter the role.');
  const picksProblem = checkPicks(input.dimensions);
  if (picksProblem) throw new ApiError(400, picksProblem);
  const library = libraryRows();
  const picked = input.dimensions.map((p) => {
    const d = library.find((row) => row.key === p.key);
    if (!d) throw new ApiError(400, `“${p.key}” isn’t in your rubric library. Reload the page and pick again.`);
    return { d, weight: p.weight };
  });
  const limits = { expiresAt: input.expiresAt ?? null, maxCandidates: input.maxCandidates ?? null };
  const problem = checkLimits(limits);
  if (problem) throw new ApiError(400, problem);
  const at = nowIso();
  const campaign: MockCampaign = {
    id: newId(),
    name,
    role,
    candidateText: input.candidateText.trim(),
    dimensions: [],
    status: 'open',
    createdAt: at,
    access: 'owner',
    expiresAt: limits.expiresAt && new Date(limits.expiresAt).toISOString(),
    maxCandidates: limits.maxCandidates,
  };
  CAMPAIGNS.unshift(campaign);
  saveDimensions(
    campaign,
    picked.map(({ d, weight }, i) => copyOf(d, weight, i, at)),
  );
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
  DIMENSIONS_BY_CAMPAIGN.delete(id);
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

// ---------------------------------------------------------------------------------------------
// The account's rubric library (eval-backend docs/ACCOUNTS.md "Rubric library per account"): the built-ins from
// src/lib/rubric.ts, then the demo account's own dimensions (LIBRARY in ./data.ts), with the backend's rules
// (src/lib/dimensions.ts). Campaigns copy what they pick, so changing the library never changes a campaign.
// ---------------------------------------------------------------------------------------------

function libraryRows(): LibraryDimension[] {
  return [
    ...DIMENSIONS.map((d) => {
      const edit = BUILTIN_EDITS[d.id];
      const text = edit ?? { name: d.name, measures: d.measures, anchors: d.anchors };
      return { key: d.id, name: text.name, measures: text.measures, anchors: { ...text.anchors }, defaultWeight: d.weight, builtin: true, edited: Boolean(edit) };
    }),
    ...LIBRARY.map((d) => ({ id: d.id, key: d.key, name: d.name, measures: d.measures, anchors: d.anchors, defaultWeight: DEFAULT_WEIGHT, builtin: false })),
  ];
}

const toLibraryDimension = (id: string) => libraryRows().find((d) => d.id === id) as LibraryDimension;

function findOwn(id: string) {
  const d = LIBRARY.find((row) => row.id === id);
  if (!d) throw new ApiError(404, 'This dimension wasn’t found. It may have been deleted; reload the page.');
  return d;
}

// GET /admin/rubric
export async function listLibrary(): Promise<LibraryDimension[]> {
  await delay();
  return clone(libraryRows());
}

// POST /admin/rubric/dimensions: 409 at 50 of the account's own.
export async function addLibraryDimension(input: NewLibraryDimension): Promise<LibraryDimension> {
  await delay();
  const fields = cleanDimension(input);
  const problem = checkNewDimension(fields);
  if (problem) throw new ApiError(400, problem.message);
  if (LIBRARY.length >= MAX_LIBRARY_DIMENSIONS) throw new ApiError(409, `Your library can hold at most ${MAX_LIBRARY_DIMENSIONS} dimensions of your own. Delete one to add another.`);
  const at = nowIso();
  const id = newId();
  LIBRARY.push({ id, key: `custom_${newId().replace(/-/g, '').slice(0, 8)}`, name: fields.name, measures: fields.measures, anchors: fields.anchors ?? null, createdAt: at, updatedAt: at });
  return clone(toLibraryDimension(id));
}

// PATCH /admin/rubric/dimensions/:id: fields left out keep their value, anchors: null clears them.
export async function updateLibraryDimension(id: string, update: LibraryDimensionUpdate): Promise<LibraryDimension> {
  await delay();
  const row = findOwn(id);
  const changes = cleanDimension(update);
  const problem = checkDimension(changes);
  if (problem) throw new ApiError(400, problem.message);
  if (changes.name !== undefined) row.name = changes.name;
  if (changes.measures !== undefined) row.measures = changes.measures;
  if (changes.anchors !== undefined) row.anchors = changes.anchors;
  row.updatedAt = nowIso();
  return clone(toLibraryDimension(id));
}

// DELETE /admin/rubric/dimensions/:id: campaigns that use it keep their copy.
export async function deleteLibraryDimension(id: string): Promise<{ ok: true }> {
  await delay();
  const row = findOwn(id);
  LIBRARY.splice(LIBRARY.indexOf(row), 1);
  return { ok: true };
}

// PATCH /admin/rubric/builtin/:key: over the current text (edited or default); anchors can't be cleared.
export async function updateBuiltinDimension(key: string, update: BuiltinDimensionUpdate): Promise<LibraryDimension> {
  await delay();
  const current = libraryRows().find((d) => d.builtin && d.key === key);
  if (!current) throw new ApiError(404, 'This dimension wasn’t found. Reload the page.');
  const changes = cleanDimension(update);
  if ('anchors' in changes && !changes.anchors) throw new ApiError(400, 'Built-in dimensions always describe 1, 3 and 5.');
  const problem = checkDimension(changes);
  if (problem) throw new ApiError(400, problem.message);
  BUILTIN_EDITS[key] = {
    name: changes.name ?? current.name,
    measures: changes.measures ?? current.measures,
    anchors: changes.anchors ?? current.anchors!,
  };
  return clone(libraryRows().find((d) => d.key === key) as LibraryDimension);
}

// DELETE /admin/rubric/builtin/:key: back to the default text.
export async function resetBuiltinDimension(key: string): Promise<{ ok: true }> {
  await delay();
  if (!DIMENSIONS.some((d) => d.id === key)) throw new ApiError(404, 'This dimension wasn’t found. Reload the page.');
  delete BUILTIN_EDITS[key];
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------
// A campaign's own rubric (eval-backend docs/ACCOUNTS.md "Round 2, phase 3" and "Rubric library per account"), with
// the backend's rules (src/lib/dimensions.ts) and order of checks: 404 campaign → 403 → 404 dimension → 400 → 409.
// ---------------------------------------------------------------------------------------------

// Each campaign's dimensions. The seeded campaigns' are made on first use from their built-in keys (the rubric's text
// and default weights), like the backend's back-fill; new campaigns get theirs when created. Every change writes the
// keys back to the campaign's `dimensions`.
const DIMENSIONS_BY_CAMPAIGN = new Map<string, CampaignDimension[]>();

// A campaign's copy of a library dimension.
function copyOf(d: LibraryDimension, weight: number, position: number, at: string): CampaignDimension {
  return { id: newId(), key: d.key, name: d.name, measures: d.measures, anchors: d.anchors && { ...d.anchors }, weight, builtin: d.builtin, position, createdAt: at, updatedAt: at };
}

function dimensionsOf(c: MockCampaign): CampaignDimension[] {
  let rows = DIMENSIONS_BY_CAMPAIGN.get(c.id);
  if (!rows) {
    const at = c.createdAt;
    rows = chosenDimensions(c.dimensions).map((d, i) => ({
      id: newId(),
      key: d.id,
      name: d.name,
      measures: d.measures,
      anchors: { ...d.anchors },
      weight: d.weight,
      builtin: true,
      position: i,
      createdAt: at,
      updatedAt: at,
    }));
    DIMENSIONS_BY_CAMPAIGN.set(c.id, rows);
  }
  return rows;
}

function saveDimensions(c: MockCampaign, rows: CampaignDimension[]) {
  DIMENSIONS_BY_CAMPAIGN.set(c.id, rows);
  c.dimensions = rows.map((d) => d.key);
}

// The campaign, for a change to its rubric: 404 unknown, 403 below admin.
function campaignToChange(id: string): MockCampaign {
  const c = findCampaign(id);
  if (!c) throw new ApiError(404, 'No campaign with this id.');
  if (!canAdminCampaign(c.access)) throw new ApiError(403, 'Only the campaign’s owner or an admin can change its rubric.');
  return c;
}

const findDimension = (c: MockCampaign, dimensionId: string) => {
  const d = dimensionsOf(c).find((row) => row.id === dimensionId);
  if (!d) throw new ApiError(404, 'This dimension or campaign wasn’t found. It may have been removed; reload the page.');
  return d;
};

// GET /admin/campaigns/:id/dimensions: any member.
export async function listDimensions(campaignId: string): Promise<CampaignDimension[]> {
  await delay();
  const c = findCampaign(campaignId);
  if (!c) throw new ApiError(404, 'No campaign with this id.');
  return clone(dimensionsOf(c));
}

// POST /admin/campaigns/:id/dimensions { key, weight? }: a copy of a library dimension at the end, at its default
// weight unless one is sent. 400 for a key not in the library, 409 when the campaign already has it or has 20.
export async function addDimension(campaignId: string, input: DimensionFromLibrary): Promise<CampaignDimension> {
  await delay();
  const c = campaignToChange(campaignId);
  const d = libraryRows().find((row) => row.key === input.key);
  if (!d) throw new ApiError(400, 'That dimension isn’t in your rubric library any more. Reload the page.');
  if (input.weight !== undefined) {
    const problem = checkWeight(input.weight);
    if (problem) throw new ApiError(400, problem);
  }
  const rows = dimensionsOf(c);
  if (rows.some((row) => row.key === d.key)) throw new ApiError(409, `This campaign already scores “${d.name}”.`);
  if (rows.length >= MAX_CAMPAIGN_DIMENSIONS) throw new ApiError(409, `A campaign can have at most ${MAX_CAMPAIGN_DIMENSIONS} dimensions.`);
  const position = rows.length ? Math.max(...rows.map((row) => row.position)) + 1 : 0;
  const row = copyOf(d, input.weight ?? d.defaultWeight, position, nowIso());
  saveDimensions(c, [...rows, row]);
  return clone(row);
}

// PATCH /admin/campaigns/:id/dimensions/:dimId { weight }: the weight only (text is edited in the library).
export async function updateDimension(campaignId: string, dimensionId: string, update: DimensionWeightUpdate): Promise<CampaignDimension> {
  await delay();
  const c = campaignToChange(campaignId);
  const row = findDimension(c, dimensionId);
  if (Object.keys(update).some((field) => field !== 'weight')) throw new ApiError(400, 'Only the weight can change here. Edit the text on the Rubric page.');
  const problem = checkWeight(update.weight);
  if (problem) throw new ApiError(400, problem);
  row.weight = update.weight;
  row.updatedAt = nowIso();
  return clone(row);
}

// DELETE /admin/campaigns/:id/dimensions/:dimId: a custom or built-in one. 409 when only 3 are left.
export async function deleteDimension(campaignId: string, dimensionId: string): Promise<{ ok: true }> {
  await delay();
  const c = campaignToChange(campaignId);
  const row = findDimension(c, dimensionId);
  const rows = dimensionsOf(c);
  if (rows.length <= MIN_CAMPAIGN_DIMENSIONS) throw new ApiError(409, `A campaign needs at least ${MIN_CAMPAIGN_DIMENSIONS} dimensions.`);
  saveDimensions(c, rows.filter((d) => d !== row));
  return { ok: true };
}

// POST /admin/rubric/enhance. THE MOCK HAS NO AI: it tidies the draft with a fixed template (the same draft always
// gives the same answer), so the page's suggestion flow can be tried. The campaign page says it's demo text.
// 20 rewrites an hour, like the backend (429).
const enhanceCalls: number[] = [];
export async function enhanceDimension(draft: { name: string; measures: string }): Promise<EnhancedDimension> {
  await delay();
  const problem = checkEnhanceDraft(draft);
  if (problem) throw new ApiError(400, problem);
  const now = Date.now();
  while (enhanceCalls.length && now - enhanceCalls[0] > 3_600_000) enhanceCalls.shift();
  if (enhanceCalls.length >= 20) throw new ApiError(429, enhanceWaitText((enhanceCalls[0] + 3_600_000 - now) / 1000));
  enhanceCalls.push(now);

  const plain = (text: string) => text.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  const measures = plain(draft.measures);
  const name = plain(draft.name) || measures.split(' ').slice(0, 4).join(' ');
  const title = (name.charAt(0).toUpperCase() + name.slice(1)).slice(0, DIMENSION_NAME_MAX).trim();
  const topic = title.toLowerCase();
  const detail = measures ? (/[.!?]$/.test(measures) ? measures : `${measures}.`) : `How the candidate handles ${topic}.`;
  return {
    name: title,
    measures: `${detail} Look for it in the candidate's prompts and in what they do with the agent's work: what they ask for, what they check and what they change.`.slice(0, 1000),
    anchors: {
      1: `No sign of ${topic} in the sessions; the agent's output is taken as it comes.`.slice(0, 300),
      3: `Some attention to ${topic}, but only now and then or after something went wrong.`.slice(0, 300),
      5: `Clear, steady attention to ${topic} throughout, stated before the work starts.`.slice(0, 300),
    },
  };
}

// POST /admin/campaigns/:id/ai-filter. THE MOCK HAS NO AI: it matches keywords in the request against the finished
// reports' scores (dimension names, "strong"/"weak", secrets, staying in the project), always the same way, so the
// page's flow can be tried. Its reasons start with "Demo match", and the page says it's demo data. Any member; 404
// unknown campaign; 20 an hour (429).
const aiFilterCalls: number[] = [];
export async function aiFilter(campaignId: string, query: string): Promise<AiFilterResult> {
  await new Promise((resolve) => setTimeout(resolve, 900)); // a little slower, so the working state shows
  const problem = checkAiFilterQuery(query);
  if (problem) throw new ApiError(400, problem);
  const c = findCampaign(campaignId);
  if (!c) throw new ApiError(404, 'This campaign wasn’t found, or it isn’t shared with you.');
  const now = Date.now();
  while (aiFilterCalls.length && now - aiFilterCalls[0] > 3_600_000) aiFilterCalls.shift();
  if (aiFilterCalls.length >= 20) throw new ApiError(429, 'Too many AI filter requests this hour; try again later.');
  aiFilterCalls.push(now);

  const text = query.toLowerCase();
  const weak = /\b(weak|low|poor|bad|struggl)/.test(text);
  // A dimension counts as mentioned by its full name or its first word ("verification", "scope", "critical").
  const mentioned = dimensionsOf(c).filter((d) => {
    const name = d.name.toLowerCase();
    return text.includes(name) || text.includes(name.split(/[\s-]/)[0]);
  });
  const wantsCleanSecrets = /secret/.test(text) && /\b(no|without|clean|never)\b/.test(text);
  const wantsOutside = /(outside|left the project|isolation)/.test(text);

  const matches = INVITES.filter((inv) => inv.campaignId === c.id && inv.reportRow?.status === 'done' && inv.reportRow.report).flatMap((inv) => {
    const report = inv.reportRow!.report!;
    const scores = report.evaluation.scores;
    const overall = toRow(inv).report?.overall ?? null;
    if (wantsCleanSecrets && report.secretHygiene !== 'green') return [];
    if (wantsOutside && report.isolation !== 'violated') return [];
    const hits = mentioned.map((d) => ({ d, score: scores[d.key] }));
    if (hits.some((h) => typeof h.score !== 'number' || (weak ? h.score > 2 : h.score < 4))) return [];
    if (!hits.length && !wantsCleanSecrets && !wantsOutside && (overall === null || (weak ? overall > 2.5 : overall < 3.5))) return [];
    const key = hits.length ? hits.reduce((sum, h) => sum + (h.score as number), 0) : (overall ?? 0);
    const why = hits.length ? hits.map((h) => `${h.d.name} ${h.score}/5`).join(', ') : `overall ${overall?.toFixed(1) ?? 'not scored'}`;
    const checks = [wantsCleanSecrets && 'no secrets found', wantsOutside && 'touched files outside the project'].filter(Boolean).join(', ');
    return [{ id: inv.id, key, reason: `Demo match: ${[why, checks].filter(Boolean).join('; ')}.` }];
  });
  matches.sort((a, b) => (weak ? a.key - b.key : b.key - a.key));
  const understood = mentioned.length > 0 || wantsCleanSecrets || wantsOutside;
  const note = !matches.length
    ? 'Demo data: no finished report matched the keywords in this request.'
    : !understood
      ? 'Demo data: the mock only understands dimension names, strong or weak, secrets and staying in the project, so it listed the strongest overall scores.'
      : undefined;
  return { candidates: matches.map(({ id, reason }) => ({ id, reason })), ...(note ? { note } : {}) };
}

// The report chat (GET, POST, DELETE /admin/invites/:id/chat). The mock keeps one thread per candidate in memory and
// answers every question with the same demo reply, which says so. 404 unless the candidate has a finished report.
const CHATS = new Map<string, ChatMessage[]>();
const DEMO_REPLY =
  'This is a demo answer, not AI. With live data, the answer comes from this candidate’s report only: the summary, scores, remarks, evidence and the two checks.\n\nIt never sees the candidate’s prompts or code.';

function chatFor(inviteId: string): ChatMessage[] {
  const inv = findInvite(inviteId);
  if (!inv || inv.reportRow?.status !== 'done') throw new ApiError(404, 'This candidate wasn’t found, or their report isn’t ready.');
  if (!CHATS.has(inviteId)) CHATS.set(inviteId, []);
  return CHATS.get(inviteId)!;
}

export async function listChat(inviteId: string): Promise<ChatMessage[]> {
  return clone(chatFor(inviteId));
}

export async function askChat(inviteId: string, message: string): Promise<ChatMessage> {
  const problem = checkChatMessage(message);
  if (problem) throw new ApiError(400, problem);
  const thread = chatFor(inviteId);
  await new Promise((resolve) => setTimeout(resolve, 1200)); // a little slower, so the pending state shows
  const now = new Date().toISOString();
  thread.push({ id: `q${thread.length + 1}`, role: 'user', content: message.trim(), createdAt: now });
  const reply: ChatMessage = { id: `a${thread.length + 1}`, role: 'assistant', content: DEMO_REPLY, createdAt: now };
  thread.push(reply);
  return clone(reply);
}

export async function clearChat(inviteId: string): Promise<{ ok: true }> {
  chatFor(inviteId).length = 0;
  return { ok: true };
}
