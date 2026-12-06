// GET /api/invite?code=INV-XXXX-XXXX  ->  backend GET /v0/invites/:code (eval-backend docs/ACCOUNTS.md,
// "Round 2, phase 1"). Public: the downloads page (/start/claude-code?code=) calls it, signed out, to know
// whether to ask the candidate's name before the install steps, and to show the campaign's message.
//
// 200 { role, candidateName, status, company, candidateText } · 400 the code doesn't look like one · 404
// unknown code · 429 too many. Only those five fields are passed on (not the terms or anything else the
// plugin gets); company and candidateText are null outside a campaign. The visitor's IP
// goes along as X-Client-Ip, so the backend's per-IP limit counts each person, not this server.

import type { NextRequest } from 'next/server';
import { normalizeInviteCode } from '@/components/marketing/invite-code';
import { callBackend, clientIp, rejectForeignRequest } from '@/lib/live/backend';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;
  const code = normalizeInviteCode(request.nextUrl.searchParams.get('code'));
  if (!code) return Response.json({ message: 'That isn’t a valid invite code.' }, { status: 400, headers: NO_STORE });

  const upstream = await callBackend(`/v0/invites/${encodeURIComponent(code)}`, { method: 'GET', clientIp: clientIp(request) });
  const data: unknown = await upstream.json().catch(() => null);
  const fields = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  if (upstream.ok) {
    const text = (v: unknown) => (typeof v === 'string' && v ? v : null);
    return Response.json(
      {
        role: text(fields.role),
        candidateName: text(fields.candidateName),
        status: fields.status,
        company: text(fields.company),
        candidateText: text(fields.candidateText),
      },
      { headers: NO_STORE },
    );
  }
  const message = typeof fields.message === 'string' ? fields.message : 'Something went wrong. Try again.';
  return Response.json({ message }, { status: upstream.status, headers: NO_STORE });
}
