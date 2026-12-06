// GET /api/campaign?c=<campaign id>  ->  backend GET /v0/campaigns/:id (eval-backend docs/ACCOUNTS.md,
// "Candidate invite emails and the careers-page link"). Public: the careers-page link (/start?c=) calls it,
// signed out.
//
// 200 { role, company, candidateText, open, reason } · 404 unknown or malformed id · 429 too many requests.
// reason: why it takes no new candidates (closed, expired or full; null while open; eval-backend docs/ACCOUNTS.md
// "Round 2, phase 2"). Only those five fields are passed on, whatever else the backend sends. The visitor's IP goes along as
// X-Client-Ip, so the backend's per-IP limit counts each person, not this server.

import type { NextRequest } from 'next/server';
import { asClosedReason } from '@/lib/campaign';
import { callBackend, clientIp, isUuid, rejectForeignRequest } from '@/lib/live/backend';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;
  const id = request.nextUrl.searchParams.get('c')?.trim();
  // A malformed id answers like an unknown one, without asking the backend.
  if (!isUuid(id)) return Response.json({ message: 'No campaign with this id.' }, { status: 404, headers: NO_STORE });

  const upstream = await callBackend(`/v0/campaigns/${id.toLowerCase()}`, { method: 'GET', clientIp: clientIp(request) });
  const data: unknown = await upstream.json().catch(() => null);
  const fields = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  if (upstream.ok) {
    return Response.json(
      {
        role: typeof fields.role === 'string' ? fields.role : '',
        company: typeof fields.company === 'string' && fields.company ? fields.company : null,
        candidateText: typeof fields.candidateText === 'string' ? fields.candidateText : '',
        open: fields.open === true,
        reason: asClosedReason(fields.reason),
      },
      { headers: NO_STORE },
    );
  }
  const message = typeof fields.message === 'string' ? fields.message : 'Something went wrong. Try again.';
  return Response.json({ message }, { status: upstream.status, headers: NO_STORE });
}
