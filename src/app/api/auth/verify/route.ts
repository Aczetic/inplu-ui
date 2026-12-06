// POST /api/auth/verify  body { email, code }  ->  backend POST /auth/verify (eval-backend docs/ACCOUNTS.md)
// On success the backend returns the account; we set the signed session cookie with its id and email
// (src/lib/live/session.ts) and answer 200 { ok: true }. Wrong or expired code: 400 { message }.

import { NextResponse } from 'next/server';
import { callBackend, clientIp, readFields, rejectForeignRequest, relayAuthAnswer } from '@/lib/live/backend';
import { createSessionToken, SESSION_COOKIE, SESSION_DAYS, sessionConfigured, sessionCookieOptions } from '@/lib/live/session';

export async function POST(request: Request) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;
  // Checked first, so a correct code isn't used up when we couldn't sign the person in anyway.
  if (!sessionConfigured()) {
    return Response.json({ message: 'Sign-in isn’t set up on this server yet.' }, { status: 503 });
  }

  const body = await readFields(request, ['email', 'code']);
  const upstream = await callBackend('/auth/verify', { method: 'POST', body, clientIp: clientIp(request) });
  if (!upstream.ok) return relayAuthAnswer(upstream);

  const data = (await upstream.json().catch(() => null)) as { user?: { id?: unknown; email?: unknown } } | null;
  const id = data?.user?.id;
  const email = data?.user?.email;
  if (typeof id !== 'string' || typeof email !== 'string') {
    return Response.json({ message: 'Signing in didn’t work. Try again.' }, { status: 502 });
  }

  const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  response.cookies.set(SESSION_COOKIE, await createSessionToken({ id, email }), { ...sessionCookieOptions, maxAge: SESSION_DAYS * 24 * 60 * 60 });
  return response;
}
