// Forwards the dashboard's data calls to the backend admin API (eval-backend docs/ARCHITECTURE.md §7.2,
// §7.3, and docs/ACCOUNTS.md for accounts and campaigns), for the signed-in recruiter.
//
//   /api/admin/<path>?<query>  ->  ${BACKEND_URL}/admin/<path>?<query>
//                                  with X-Admin-Key (src/lib/live/backend.ts) and X-User-Id (the session's account)
//
// Requests from other sites, and POSTs, PATCHes or DELETEs that aren't JSON, are refused first (rejectForeignRequest).
// The backend's status and JSON body are passed through unchanged. Only the paths in ALLOWED are
// forwarded. Every request needs a valid session cookie: src/proxy.ts checks it first, and it is read
// again here, because the account id it holds is what the backend scopes the answer to.

import { NextResponse, type NextRequest } from 'next/server';
import { callBackend, clientIp, rejectForeignRequest } from '@/lib/live/backend';
import { readSession, SESSION_COOKIE, sessionCookieOptions } from '@/lib/live/session';

const ID = '[0-9a-fA-F-]{1,64}'; // invite and campaign ids are UUIDs
const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'; // exactly one, for deletes and new routes

// The admin routes the dashboard uses, by method. Anything else gets 404 without reaching the backend.
type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

const ALLOWED: Record<Method, RegExp[]> = {
  GET: [
    /^me$/, // the signed-in account
    /^invites$/, // the candidate list
    new RegExp(`^invites/${ID}$`), // one candidate
    new RegExp(`^invites/${ID}/events$`), // one candidate's timeline
    /^events$/, // the activity feed (?limit&beforeId)
    new RegExp(`^reports/${ID}$`), // one candidate's report
    /^campaigns$/, // the account's campaigns
    new RegExp(`^campaigns/${ID}$`), // one campaign
    new RegExp(`^campaigns/${UUID}/dimensions$`), // its rubric, in order (any member)
    /^rubric$/, // the account's rubric library: built-ins, then its own dimensions
    new RegExp(`^invites/${UUID}/chat$`), // the caller's report chat about one candidate (any member)
  ],
  POST: [
    /^invites$/, // create an invite
    new RegExp(`^invites/${ID}/revoke$`),
    new RegExp(`^invites/${ID}/resend$`), // email the invite code again (429 within 2 minutes of the last email)
    new RegExp(`^invites/${ID}/decision$`), // move forward or not selected (final; emails the candidate)
    new RegExp(`^reports/${ID}/retry$`),
    /^campaigns$/, // create a campaign
    new RegExp(`^campaigns/${ID}/status$`), // open or close (owner or admin)
    new RegExp(`^campaigns/${ID}/share$`), // email a share link (owner or admin)
    /^shares\/accept$/, // accept a share link's token
    new RegExp(`^campaigns/${UUID}/dimensions$`), // add a dimension from the library (owner or admin)
    /^rubric\/dimensions$/, // add a dimension to the account's library
    /^rubric\/enhance$/, // the AI helper rewrites a draft dimension (any account; 20 an hour)
    new RegExp(`^campaigns/${UUID}/ai-filter$`), // "Ask AI": the campaign's candidates matching a request (any member)
    new RegExp(`^invites/${UUID}/chat$`), // ask the report chat a question (any member; up to ~60 s)
  ],
  PATCH: [
    /^me$/, // the account's settings
    new RegExp(`^campaigns/${ID}$`), // end date and candidate limit (owner or admin)
    new RegExp(`^campaigns/${UUID}/dimensions/${UUID}$`), // a dimension's weight (owner or admin)
    new RegExp(`^rubric/dimensions/${UUID}$`), // edit one of the account's own library dimensions
    /^rubric\/builtin\/[a-zA-Z]{1,40}$/, // the account's own text for a built-in dimension (a built-in id)
  ],
  DELETE: [
    new RegExp(`^invites/${UUID}$`), // delete a candidate for good (the campaign's owner or an admin)
    new RegExp(`^campaigns/${UUID}$`), // delete a campaign and everything in it (its owner or an admin)
    new RegExp(`^campaigns/${UUID}/dimensions/${UUID}$`), // remove a dimension from its rubric (owner or admin; at least 3 stay)
    new RegExp(`^rubric/dimensions/${UUID}$`), // delete one of the account's own library dimensions (campaigns keep their copy)
    /^rubric\/builtin\/[a-zA-Z]{1,40}$/, // reset a built-in dimension to its default text
    new RegExp(`^invites/${UUID}/chat$`), // "New chat": clear the caller's own thread
  ],
};

// The AI routes call an LLM on the backend: the AI filter runs a loop of up to 45 s, the rubric helper may ask twice,
// the report chat answers within 60 s. Only their POSTs are slow.
// They get a longer wait than the 15 s default, and the function may run that long (maxDuration, in seconds).
const SLOW = [new RegExp(`^campaigns/${UUID}/ai-filter$`), /^rubric\/enhance$/, new RegExp(`^invites/${UUID}/chat$`)];
const SLOW_TIMEOUT_MS = 62_000; // a little over the backend's own 60 s, so its 502 arrives first
export const maxDuration = 65;

async function forward(request: NextRequest, method: Method, segments: string[]) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;
  const session = await readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return Response.json({ message: 'Sign in to continue.' }, { status: 401 });
  }

  const path = segments.join('/');
  if (!ALLOWED[method].some((pattern) => pattern.test(path))) {
    return Response.json({ message: 'Not found.' }, { status: 404 });
  }

  // GET and DELETE go upstream without a body (so without Content-Type): the backend's DELETE routes take none,
  // and it refuses an empty body marked as JSON.
  const body = method === 'GET' || method === 'DELETE' ? undefined : await request.text();
  const upstream = await callBackend(`/admin/${path}${request.nextUrl.search}`, {
    method,
    body,
    userId: session.id,
    clientIp: clientIp(request),
    timeoutMs: method === 'POST' && SLOW.some((pattern) => pattern.test(path)) ? SLOW_TIMEOUT_MS : undefined,
  });

  const response = new NextResponse(await upstream.text(), {
    status: upstream.status,
    headers: { 'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json', 'Cache-Control': 'no-store' },
  });
  // 401 from the backend: the account in the cookie is unknown or not verified (e.g. removed). Treat it as
  // signed out: clear the cookie, so the proxy sends the next page load to /login (the page's data call
  // already does, see src/lib/live/api.ts).
  if (upstream.status === 401) response.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions, maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest, ctx: RouteContext<'/api/admin/[...path]'>) {
  return forward(request, 'GET', (await ctx.params).path);
}

export async function POST(request: NextRequest, ctx: RouteContext<'/api/admin/[...path]'>) {
  return forward(request, 'POST', (await ctx.params).path);
}

export async function PATCH(request: NextRequest, ctx: RouteContext<'/api/admin/[...path]'>) {
  return forward(request, 'PATCH', (await ctx.params).path);
}

export async function DELETE(request: NextRequest, ctx: RouteContext<'/api/admin/[...path]'>) {
  return forward(request, 'DELETE', (await ctx.params).path);
}
