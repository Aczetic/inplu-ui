// Every data call the app makes. Pages import only from here.
// With NEXT_PUBLIC_DATA_SOURCE=live (src/lib/live/mode.ts) the calls go to the real backend through
// the /api/admin route handler, which keeps the admin key on the server (src/lib/live/api.ts).
// Otherwise they use the in-memory mock (src/lib/mock/api.ts), so demos work without a backend.

import * as live from './live/api';
import { LIVE_DATA } from './live/mode';
import * as mock from './mock/api';
import type {
  AccountUpdate,
  ActivityEvent,
  AiFilterResult,
  ApplyResult,
  Campaign,
  CampaignLimitsUpdate,
  CampaignDimension,
  CampaignStatus,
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
} from './types';

const source = LIVE_DATA ? live : mock;

export const api = {
  // GET /admin/invites
  listInvites: (): Promise<InviteRow[]> => source.listInvites(),
  // GET /admin/invites/:id (null when unknown)
  getInvite: (id: string): Promise<InviteDetail | null> => source.getInvite(id),
  // GET /admin/invites/:id/events
  listInviteEvents: (id: string): Promise<ActivityEvent[]> => source.listInviteEvents(id),
  // GET /admin/events?limit&beforeId
  listEvents: (opts: { limit?: number; beforeId?: string } = {}): Promise<FeedEvent[]> => source.listEvents(opts),
  // GET /admin/reports/:inviteId (null before the candidate submits)
  getReport: (inviteId: string): Promise<ReportRow | null> => source.getReport(inviteId),
  // POST /admin/invites, once per candidate (email, and the name when given), optionally in a campaign. The
  // backend emails each candidate their code; `emailed` says whether it did.
  createInvites: (input: { invitees: { email: string; name?: string }[]; role: string; campaignId?: string }): Promise<CreatedInvite[]> =>
    source.createInvites(input),
  // POST /admin/invites/:id/revoke
  revokeInvite: (id: string): Promise<{ ok: true; status: 'revoked'; revokedAt: string }> => source.revokeInvite(id),
  // POST /admin/reports/:inviteId/retry
  retryReport: (inviteId: string): Promise<{ ok: true; status: 'queued' }> => source.retryReport(inviteId),
  // POST /admin/invites/:id/decision: final; emails the candidate when the invite has an address
  decideInvite: (id: string, decision: Decision): Promise<DecisionResult> => source.decideInvite(id, decision),
  // DELETE /admin/invites/:id (the campaign's owner or an admin): deletes the invite with its shared sessions, report
  // and timeline, for good. 403 for anyone else, 404 unknown or not in the account's campaigns.
  deleteInvite: (id: string): Promise<{ ok: true }> => source.deleteInvite(id),
  // POST /admin/invites/:id/resend: emails the candidate their code again. 409 when the invite is closed or
  // has no email address; 429 within 2 minutes of the last email (the message says how long to wait).
  resendInvite: (id: string): Promise<{ ok: true }> => source.resendInvite(id),

  // GET /admin/me: the signed-in account (the demo account with the mock)
  getMe: (): Promise<User> => source.getMe(),
  // PATCH /admin/me: name, company, website, reply-to, invite validity, suggested roles (rules: src/lib/account.ts)
  updateMe: (update: AccountUpdate): Promise<User> => source.updateMe(update),

  // The candidate's public status page (/status): GET /v0/invites/:code/status, through /api/status with
  // live data. null for an unknown code.
  getCandidateStatus: (code: string): Promise<CandidateStatus | null> => source.getCandidateStatus(code),

  // A campaign's careers-page link (/start?c=<id>), public. With live data both go through our route
  // handlers (/api/campaign, /api/apply), which call the backend from the server.
  // GET /v0/campaigns/:id: the role, company and text to show; null for an unknown or malformed id.
  getPublicCampaign: (id: string): Promise<PublicCampaign | null> => source.getPublicCampaign(id),
  // POST /v0/campaigns/:id/apply { name, email }: the backend emails the candidate an invite code, or says the
  // email already has one (ApplyResult). Errors carry the status: 400 bad name or email, 404 unknown campaign,
  // 409 the campaign takes no new candidates (ApiError.reason: closed, expired or full), 429 too many tries.
  applyToCampaign: (id: string, candidate: { name: string; email: string }): Promise<ApplyResult> => source.applyToCampaign(id, candidate),

  // The downloads page (/start/claude-code?code=), public. With live data both go through our route handlers
  // (/api/invite, /api/invite/name).
  // GET /v0/invites/:code: the role, name (null until given), status, and the campaign's company and message for
  // candidates (null outside a campaign); null for an unknown code.
  getPublicInvite: (code: string): Promise<PublicInvite | null> => source.getPublicInvite(code),
  // POST /v0/invites/:code/name { name }: sets the candidate's name. 400 bad name, 404 unknown code,
  // 409 the invite is completed, expired or revoked, 429 too many tries.
  setCandidateName: (code: string, name: string): Promise<{ ok: true }> => source.setCandidateName(code, name),

  // Campaigns (eval-backend docs/ACCOUNTS.md): the account's own and those shared with it.
  // GET /admin/campaigns
  listCampaigns: (): Promise<Campaign[]> => source.listCampaigns(),
  // GET /admin/campaigns/:id (null when unknown or not shared with the account)
  getCampaign: (id: string): Promise<Campaign | null> => source.getCampaign(id),
  // POST /admin/campaigns: a name, a role and 3 to 20 dimensions from the library, each { key, weight } (400 otherwise;
  // src/lib/dimensions.ts checkPicks); an optional end date and candidate limit (rules: src/lib/campaign.ts)
  createCampaign: (input: NewCampaign): Promise<Campaign> => source.createCampaign(input),
  // PATCH /admin/campaigns/:id { expiresAt?, maxCandidates? } (owner or admin): change or clear (null) the end
  // date and the candidate limit; fields left out keep their value
  updateCampaignLimits: (id: string, update: CampaignLimitsUpdate): Promise<Campaign> => source.updateCampaignLimits(id, update),
  // POST /admin/campaigns/:id/status (owner or admin): open or close (shown as "Expired"); closed campaigns keep
  // their candidates and reports
  setCampaignStatus: (id: string, status: CampaignStatus): Promise<Campaign> => source.setCampaignStatus(id, status),
  // DELETE /admin/campaigns/:id (owner or admin): deletes the campaign with all its candidates (sessions, reports,
  // timelines), team access, pending team invites and rubric, for good. 403 for anyone else, 404 non-member.
  deleteCampaign: (id: string): Promise<{ ok: true }> => source.deleteCampaign(id),
  // POST /admin/campaigns/:id/share { email, role } (owner or admin): emails a share link to a teammate, who
  // joins with that role once they accept
  shareCampaign: (id: string, email: string, role: ShareRole): Promise<{ ok: true }> => source.shareCampaign(id, email, role),
  // POST /admin/shares/accept: the share link's token adds the campaign to the account
  acceptShare: (token: string): Promise<{ campaignId: string }> => source.acceptShare(token),

  // The account's rubric library (eval-backend docs/ACCOUNTS.md "Rubric library per account"; rules:
  // src/lib/dimensions.ts): the built-ins and the account's own dimensions, which campaigns pick from. Only the signed-in
  // account's own; built-ins can't change. Campaigns copy what they pick, so changes here never touch them.
  // GET /admin/rubric: built-ins first, then the account's own, oldest first
  listLibrary: (): Promise<LibraryDimension[]> => source.listLibrary(),
  // POST /admin/rubric/dimensions: a new dimension of the account's own (409 at 50)
  addLibraryDimension: (input: NewLibraryDimension): Promise<LibraryDimension> => source.addLibraryDimension(input),
  // PATCH /admin/rubric/dimensions/:id: any of name, measures, anchors (null clears them)
  updateLibraryDimension: (id: string, update: LibraryDimensionUpdate): Promise<LibraryDimension> => source.updateLibraryDimension(id, update),
  // DELETE /admin/rubric/dimensions/:id: campaigns that use it keep their copy
  deleteLibraryDimension: (id: string): Promise<{ ok: true }> => source.deleteLibraryDimension(id),
  // PATCH /admin/rubric/builtin/:key: the account's own text for a built-in (eval-backend docs/ACCOUNTS.md "Editing
  // built-in dimensions"); DELETE brings back the default. Weights don't change; campaigns copy the text they pick.
  updateBuiltinDimension: (key: string, update: BuiltinDimensionUpdate): Promise<LibraryDimension> => source.updateBuiltinDimension(key, update),
  resetBuiltinDimension: (key: string): Promise<{ ok: true }> => source.resetBuiltinDimension(key),

  // A campaign's own rubric (eval-backend docs/ACCOUNTS.md "Round 2, phase 3" and "Rubric library per account").
  // Any member reads it; the owner and admins change it (403 otherwise). Reports already written keep the rubric
  // they were scored with.
  // GET /admin/campaigns/:id/dimensions: in order
  listDimensions: (campaignId: string): Promise<CampaignDimension[]> => source.listDimensions(campaignId),
  // POST /admin/campaigns/:id/dimensions { key, weight? }: a copy of a library dimension at the end (weight left out:
  // its default). 409 when the campaign already has it or has 20.
  addDimension: (campaignId: string, input: DimensionFromLibrary): Promise<CampaignDimension> => source.addDimension(campaignId, input),
  // PATCH /admin/campaigns/:id/dimensions/:dimId { weight }: the weight only
  updateDimension: (campaignId: string, dimensionId: string, update: DimensionWeightUpdate): Promise<CampaignDimension> =>
    source.updateDimension(campaignId, dimensionId, update),
  // DELETE /admin/campaigns/:id/dimensions/:dimId: a custom or built-in one. 409 at 3 dimensions.
  deleteDimension: (campaignId: string, dimensionId: string): Promise<{ ok: true }> => source.deleteDimension(campaignId, dimensionId),
  // POST /admin/rubric/enhance { name, measures }: the AI helper rewrites a draft dimension (any signed-in account;
  // 20 an hour). Nothing is stored. 429 too many, 502 the AI failed, 503 not set up. The mock's answer is made up.
  enhanceDimension: (draft: { name: string; measures: string }): Promise<EnhancedDimension> => source.enhanceDimension(draft),

  // POST /admin/campaigns/:id/ai-filter { query } (any member; rules: src/lib/ai-filter.ts): the campaign's candidates
  // that match a request in plain words, best first, each with a reason. Can take up to ~45 s. 429 too many (20 an
  // hour), 502 the AI failed or took too long, 503 not set up: the error's message says which. The mock's answer is
  // a keyword match on the scores, not AI.
  aiFilter: (campaignId: string, query: string): Promise<AiFilterResult> => source.aiFilter(campaignId, query),

  // The report chat (eval-backend docs/ACCOUNTS.md "Report chat"; rules: src/lib/report-chat.ts). Any member of the
  // campaign; each account sees only its own thread. 404 when not a member or the report isn't done.
  // GET /admin/invites/:id/chat: the thread, oldest first.
  listChat: (inviteId: string): Promise<ChatMessage[]> => source.listChat(inviteId),
  // POST /admin/invites/:id/chat { message }: stores the question and returns the answer. Can take up to ~60 s.
  // 429 too many (30 an hour), 502 the AI failed, 503 not set up: the error's message says which. The mock's
  // answer is a fixed demo reply.
  askChat: (inviteId: string, message: string): Promise<ChatMessage> => source.askChat(inviteId, message),
  // DELETE /admin/invites/:id/chat: clears the caller's own thread ("New chat").
  clearChat: (inviteId: string): Promise<{ ok: true }> => source.clearChat(inviteId),
};
