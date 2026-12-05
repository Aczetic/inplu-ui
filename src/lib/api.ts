// Every data call the app makes. Today it is backed by the in-memory mock (src/lib/mock/api.ts).
// Later these call Next.js route handlers that talk to the backend server-side, so the admin key
// never reaches the browser. Pages import only from here.

import * as mock from './mock/api';
import type { ActivityEvent, FeedEvent, InviteDetail, InviteRow, ReportRow } from './types';

export const api = {
  // GET /admin/invites
  listInvites: (): Promise<InviteRow[]> => mock.listInvites(),
  // GET /admin/invites/:id (null when unknown)
  getInvite: (id: string): Promise<InviteDetail | null> => mock.getInvite(id),
  // GET /admin/invites/:id/events
  listInviteEvents: (id: string): Promise<ActivityEvent[]> => mock.listInviteEvents(id),
  // GET /admin/events?limit&beforeId
  listEvents: (opts: { limit?: number; beforeId?: string } = {}): Promise<FeedEvent[]> => mock.listEvents(opts),
  // GET /admin/reports/:inviteId (null before the candidate submits)
  getReport: (inviteId: string): Promise<ReportRow | null> => mock.getReport(inviteId),
  // POST /admin/invites, once per email; sending the email (Brevo) comes later
  createInvites: (input: { emails: string[]; role: string }): Promise<InviteRow[]> => mock.createInvites(input),
  // POST /admin/invites/:id/revoke
  revokeInvite: (id: string): Promise<{ ok: true; status: 'revoked'; revokedAt: string }> => mock.revokeInvite(id),
  // POST /admin/reports/:inviteId/retry
  retryReport: (inviteId: string): Promise<{ ok: true; status: 'queued' }> => mock.retryReport(inviteId),
  // Not in the backend yet: re-sends the invite email
  resendInvite: (id: string): Promise<{ ok: true }> => mock.resendInvite(id),
};
