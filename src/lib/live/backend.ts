// Server-side calls to the backend's /auth/* and /admin/* routes (eval-backend docs/ACCOUNTS.md).
// Server-only: the only file that reads BACKEND_URL and ADMIN_API_KEY. Used by the route handlers in
// src/app/api/ (auth and the admin forwarder), so the admin key never reaches the browser.

const TIMEOUT_MS = 15_000; // the default; the AI routes pass a longer one (see callBackend's timeoutMs)

// Checks every request to our route handlers before anything else (against login CSRF and similar):
// - the Origin header must be this site's own; it may be missing only on a GET (browsers always send it
//   on POST and DELETE, so a missing one there means the request didn't come from our pages);
// - anything but GET must say Content-Type: application/json, which a plain HTML form can't send.
// Returns the error answer (403 or 415), or null when the request may go on.
export function rejectForeignRequest(request: Request): Response | null {
  const origin = request.headers.get('origin');
  const ownOrigin = new URL(request.url).origin;
  if (origin ? origin !== ownOrigin : request.method !== 'GET') {
    return Response.json({ message: 'This request didn’t come from this site.' }, { status: 403 });
  }
  const type = request.headers.get('content-type') ?? '';
  if (request.method !== 'GET' && !/^application\/json\b/i.test(type)) {
    return Response.json({ message: 'Send the request as JSON.' }, { status: 415 });
  }
  return null;
}

// The visitor's IP address, for the backend's per-IP rate limits on sign-up and codes: the first entry of
// X-Forwarded-For (set by Vercel), else X-Real-IP. Only these headers are read; an X-Client-Ip sent by
// the browser is never passed on (callBackend builds its headers from scratch).
export function clientIp(request: Request): string | undefined {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || request.headers.get('x-real-ip')?.trim() || undefined;
}

// Calls ${BACKEND_URL}<path> with X-Admin-Key, X-User-Id when acting for a signed-in recruiter, and
// X-Client-Ip with the visitor's address (see clientIp). `body` is sent as JSON (a string is sent as it
// is). Always returns a Response: the backend's own, or a 503 (not set up) / 502 (unreachable) with a
// plain { message }.
export async function callBackend(
  path: string,
  options: { method: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; userId?: string; clientIp?: string; timeoutMs?: number },
): Promise<Response> {
  const backendUrl = process.env.BACKEND_URL;
  const adminKey = process.env.ADMIN_API_KEY;
  if (!backendUrl || !adminKey) {
    return Response.json({ message: 'The backend isn’t connected yet. Set BACKEND_URL and ADMIN_API_KEY on the server.' }, { status: 503 });
  }

  // Send a body only when there is one: the backend rejects an empty body marked as JSON.
  const body = options.body === undefined || options.body === '' ? undefined : typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
  const headers: Record<string, string> = { 'X-Admin-Key': adminKey };
  if (body) headers['Content-Type'] = 'application/json';
  if (options.userId) headers['X-User-Id'] = options.userId;
  if (options.clientIp) headers['X-Client-Ip'] = options.clientIp;

  try {
    return await fetch(`${backendUrl.replace(/\/+$/, '')}${path}`, {
      method: options.method,
      headers,
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS),
    });
  } catch {
    return Response.json({ message: 'The backend couldn’t be reached. Try again in a moment.' }, { status: 502 });
  }
}

// The answer the browser gets from an auth route: the backend's status, with { ok: true } on success
// and only { message, retryAfterSeconds } on failure (nothing else from the backend is passed on).
export async function relayAuthAnswer(upstream: Response): Promise<Response> {
  if (upstream.ok) return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  const data: unknown = await upstream.json().catch(() => null);
  const { message, retryAfterSeconds } = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  return Response.json(
    {
      message: typeof message === 'string' ? message : 'Something went wrong. Try again.',
      ...(typeof retryAfterSeconds === 'number' ? { retryAfterSeconds } : {}),
    },
    { status: upstream.status, headers: { 'Cache-Control': 'no-store' } },
  );
}

// Campaign and invite ids are UUIDs. Checked before an id goes into a backend path.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string | null | undefined): value is string => Boolean(value && UUID.test(value));

// The JSON body of a request as an object of strings, keeping only `fields` (anything else is dropped,
// so the browser can't send the backend fields we don't mean to pass on). Missing fields become ''.
export async function readFields<K extends string>(request: Request, fields: readonly K[]): Promise<Record<K, string>> {
  const data: unknown = await request.json().catch(() => null);
  const source = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  return Object.fromEntries(fields.map((f) => [f, typeof source[f] === 'string' ? (source[f] as string).trim() : ''])) as Record<K, string>;
}
