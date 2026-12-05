// Every data call the app makes. Pages import only from here.
// With NEXT_PUBLIC_DATA_SOURCE=live (src/lib/live/mode.ts) the calls go to the real backend through
// the /api/admin route handler, which keeps the admin key on the server (src/lib/live/api.ts).
// Otherwise they use the in-memory mock (src/lib/mock/api.ts), so demos work without a backend.

import * as live from './live/api';
import { LIVE_DATA } from './live/mode';
import * as mock from './mock/api';
import type { ActivityEvent, FeedEvent, InviteDetail, InviteRow, ReportRow } from './types';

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
  // POST /admin/invites, once per email; sending the email (Brevo) comes later
  createInvites: (input: { emails: string[]; role: string }): Promise<InviteRow[]> => source.createInvites(input),
  // POST /admin/invites/:id/revoke
  revokeInvite: (id: string): Promise<{ ok: true; status: 'revoked'; revokedAt: string }> => source.revokeInvite(id),
  // POST /admin/reports/:inviteId/retry
  retryReport: (inviteId: string): Promise<{ ok: true; status: 'queued' }> => source.retryReport(inviteId),
  // Not in the backend yet: re-sends the invite email (the live version says it isn't available)
  resendInvite: (id: string): Promise<{ ok: true }> => source.resendInvite(id),
};
