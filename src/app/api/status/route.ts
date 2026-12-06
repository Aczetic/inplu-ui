// GET /api/status?code=INV-XXXX-XXXX  ->  backend GET /v0/invites/:code/status (eval-backend docs/ACCOUNTS.md,
// "Candidate decisions"). Public: the candidate's /status page calls it, signed out.
//
// 200 { role, company, state } · 400 the code doesn't look like one · 404 unknown code · 429 too many checks.
// Only those three fields are passed on, whatever else the backend sends. The visitor's IP goes along as
// X-Client-Ip, so the backend's per-IP limit counts each person, not this server.

import type { NextRequest } from 'next/server';
import { normalizeInviteCode } from '@/components/marketing/invite-code';
import { callBackend, clientIp, rejectForeignRequest } from '@/lib/live/backend';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;
  const code = normalizeInviteCode(request.nextUrl.searchParams.get('code'));
  if (!code) return Response.json({ message: 'That isn’t a valid invite code.' }, { status: 400, headers: NO_STORE });

  const upstream = await callBackend(`/v0/invites/${encodeURIComponent(code)}/status`, { method: 'GET', clientIp: clientIp(request) });
  const data: unknown = await upstream.json().catch(() => null);
  const fields = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  if (upstream.ok) {
    const text = (v: unknown) => (typeof v === 'string' && v ? v : null);
    return Response.json({ role: text(fields.role), company: text(fields.company), state: fields.state }, { headers: NO_STORE });
  }
  const message = typeof fields.message === 'string' ? fields.message : 'Something went wrong. Try again.';
  return Response.json({ message }, { status: upstream.status, headers: NO_STORE });
}
