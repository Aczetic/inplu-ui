// Runs before every dashboard page and admin API call (Next.js 16 calls middleware "proxy").
// With live data, both need a valid session cookie (src/lib/live/session.ts): pages redirect to
// /login?next=…, API calls get 401. With the mock (the default), everything stays open for demos.

import { NextResponse, type NextRequest } from 'next/server';
import { LIVE_DATA } from '@/lib/live/mode';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/live/session';

export async function proxy(request: NextRequest) {
  if (!LIVE_DATA) return NextResponse.next();
  if (await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ message: 'Sign in to continue.' }, { status: 401 });
  }
  const login = new URL('/login', request.url);
  login.searchParams.set('next', pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ['/dashboard/:path*', '/api/admin/:path*'],
};
