// Sign-in and sign-out for the dashboard (see src/lib/live/session.ts).
//
// POST   /api/session  body { password }  200 and sets the session cookie · 401 wrong password · 503 not set up
// DELETE /api/session                     200 and clears the cookie

import { NextResponse, type NextRequest } from 'next/server';
import { createSessionToken, passwordMatches, SESSION_COOKIE, SESSION_DAYS, sessionConfigured, sessionCookieOptions } from '@/lib/live/session';

export async function POST(request: NextRequest) {
  if (!sessionConfigured()) {
    return NextResponse.json({ message: 'Sign-in isn’t set up on this server yet.' }, { status: 503 });
  }

  const body: unknown = await request.json().catch(() => null);
  const password = typeof body === 'object' && body !== null && 'password' in body ? body.password : null;
  if (typeof password !== 'string' || !(await passwordMatches(password))) {
    return NextResponse.json({ message: 'That password isn’t right.' }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, await createSessionToken(), { ...sessionCookieOptions, maxAge: SESSION_DAYS * 24 * 60 * 60 });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions, maxAge: 0 });
  return response;
}
