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
  Campaign,
  CampaignStatus,
  CandidateStatus,
  Decision,
  DecisionResult,
  FeedEvent,
  InviteDetail,
  InviteRow,
  NewCampaign,
  ReportRow,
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
  // POST /admin/invites, once per email, optionally in a campaign; sending the email (Brevo) comes later
  createInvites: (input: { emails: string[]; role: string; campaignId?: string }): Promise<InviteRow[]> => source.createInvites(input),
  // POST /admin/invites/:id/revoke
  revokeInvite: (id: string): Promise<{ ok: true; status: 'revoked'; revokedAt: string }> => source.revokeInvite(id),
  // POST /admin/reports/:inviteId/retry
  retryReport: (inviteId: string): Promise<{ ok: true; status: 'queued' }> => source.retryReport(inviteId),
  // POST /admin/invites/:id/decision: final; emails the candidate when the invite has an address
  decideInvite: (id: string, decision: Decision): Promise<DecisionResult> => source.decideInvite(id, decision),
  // Not in the backend yet: re-sends the invite email (the live version says it isn't available)
  resendInvite: (id: string): Promise<{ ok: true }> => source.resendInvite(id),

  // GET /admin/me: the signed-in account (the demo account with the mock)
  getMe: (): Promise<User> => source.getMe(),
  // PATCH /admin/me: name, company, website, reply-to, invite validity, suggested roles (rules: src/lib/account.ts)
  updateMe: (update: AccountUpdate): Promise<User> => source.updateMe(update),

  // The candidate's public status page (/status): GET /v0/invites/:code/status, through /api/status with
  // live data. null for an unknown code.
  getCandidateStatus: (code: string): Promise<CandidateStatus | null> => source.getCandidateStatus(code),

  // Campaigns (eval-backend docs/ACCOUNTS.md): the account's own and those shared with it.
  // GET /admin/campaigns
  listCampaigns: (): Promise<Campaign[]> => source.listCampaigns(),
  // GET /admin/campaigns/:id (null when unknown or not shared with the account)
  getCampaign: (id: string): Promise<Campaign | null> => source.getCampaign(id),
  // POST /admin/campaigns: at least MIN_CAMPAIGN_DIMENSIONS (rubric.ts), a name and a role (400 otherwise)
  createCampaign: (input: NewCampaign): Promise<Campaign> => source.createCampaign(input),
  // POST /admin/campaigns/:id/status (owner only): open or close; closed campaigns keep their candidates and reports
  setCampaignStatus: (id: string, status: CampaignStatus): Promise<Campaign> => source.setCampaignStatus(id, status),
  // POST /admin/campaigns/:id/share (owner only): emails a share link to a colleague
  shareCampaign: (id: string, email: string): Promise<{ ok: true }> => source.shareCampaign(id, email),
  // POST /admin/shares/accept: the share link's token adds the campaign to the account
  acceptShare: (token: string): Promise<{ campaignId: string }> => source.acceptShare(token),
};
