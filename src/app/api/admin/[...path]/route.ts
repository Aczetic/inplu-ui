// Forwards the dashboard's data calls to the backend admin API (eval-backend docs/ARCHITECTURE.md §7.2,
// §7.3), adding the admin key on the server so it never reaches the browser.
//
//   /api/admin/<path>?<query>  ->  ${BACKEND_URL}/admin/<path>?<query>  with X-Admin-Key: ADMIN_API_KEY
//
// The backend's status and JSON body are passed through unchanged. Only the paths in ALLOWED are
// forwarded. Every request needs a valid session cookie: src/proxy.ts checks it first, and it is
// checked again here so the admin key is never usable without signing in.

import type { NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/live/session';

const ID = '[0-9a-fA-F-]{1,64}'; // invite ids are UUIDs

// The admin routes the dashboard uses, by method. Anything else gets 404 without reaching the backend.
const ALLOWED: Record<'GET' | 'POST', RegExp[]> = {
  GET: [
    /^invites$/, // the candidate list
    new RegExp(`^invites/${ID}$`), // one candidate
    new RegExp(`^invites/${ID}/events$`), // one candidate's timeline
    /^events$/, // the activity feed (?limit&beforeId)
    new RegExp(`^reports/${ID}$`), // one candidate's report
  ],
  POST: [
    /^invites$/, // create an invite
    new RegExp(`^invites/${ID}/revoke$`),
    new RegExp(`^reports/${ID}/retry$`),
  ],
};

const TIMEOUT_MS = 15_000;

async function forward(request: NextRequest, method: 'GET' | 'POST', segments: string[]) {
  if (!(await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value))) {
    return Response.json({ message: 'Sign in to continue.' }, { status: 401 });
  }

  const backendUrl = process.env.BACKEND_URL;
  const adminKey = process.env.ADMIN_API_KEY;
  if (!backendUrl || !adminKey) {
    return Response.json({ message: 'The backend isn’t connected yet. Set BACKEND_URL and ADMIN_API_KEY on the server.' }, { status: 503 });
  }

  const path = segments.join('/');
  if (!ALLOWED[method].some((pattern) => pattern.test(path))) {
    return Response.json({ message: 'Not found.' }, { status: 404 });
  }

  // Send a body only when there is one: the backend rejects an empty body marked as JSON.
  const body = method === 'POST' ? await request.text() : '';
  const target = `${backendUrl.replace(/\/+$/, '')}/admin/${path}${request.nextUrl.search}`;

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method,
      headers: { 'X-Admin-Key': adminKey, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body || undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return Response.json({ message: 'The backend couldn’t be reached. Try again in a moment.' }, { status: 502 });
  }

  return new Response(await upstream.text(), {
    status: upstream.status,
    headers: { 'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json', 'Cache-Control': 'no-store' },
  });
}

export async function GET(request: NextRequest, ctx: RouteContext<'/api/admin/[...path]'>) {
  return forward(request, 'GET', (await ctx.params).path);
}

export async function POST(request: NextRequest, ctx: RouteContext<'/api/admin/[...path]'>) {
  return forward(request, 'POST', (await ctx.params).path);
}
