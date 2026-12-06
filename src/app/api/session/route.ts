// Sign-out for the dashboard (see src/lib/live/session.ts). Signing in happens at /api/auth/verify.
//
// DELETE /api/session  200 and clears the session cookie (Content-Type: application/json, same origin)

import { NextResponse } from 'next/server';
import { rejectForeignRequest } from '@/lib/live/backend';
import { SESSION_COOKIE, sessionCookieOptions } from '@/lib/live/session';

export async function DELETE(request: Request) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions, maxAge: 0 });
  return response;
}
