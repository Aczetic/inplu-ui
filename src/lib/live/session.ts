// The dashboard's session: a signed cookie that says which recruiter account is signed in.
// Server-only: set by /api/auth/verify, cleared by /api/session, read by src/proxy.ts and the admin route
// (/api/admin), which sends the account id to the backend as X-User-Id (eval-backend docs/ACCOUNTS.md).
// Uses Web Crypto only, so it runs in the proxy as well as in route handlers.
//
// The cookie holds "<payload>.<signature>": the payload is { id, email, exp } as base64url JSON, and the
// signature is HMAC-SHA256 of the payload with SESSION_SECRET. Anyone can read the payload, but nobody
// without the secret can change it or make a new one.

export const SESSION_COOKIE = 'inplu_session';
export const SESSION_DAYS = 7;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

// The signed-in account, as stored in the cookie. `expires` is in ms since 1970.
export type Session = { id: string; email: string; expires: number };

const encoder = new TextEncoder();
const decoder = new TextDecoder();

// SESSION_SECRET must be long enough to resist guessing; a short one counts as not set.
function sessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

// Sessions can be signed (the auth routes answer 503 otherwise).
export function sessionConfigured(): boolean {
  return sessionSecret() !== null;
}

function hmacKey(secret: string) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

const toBase64Url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

// A new session token for this account, valid for SESSION_DAYS. Call only when sessionConfigured() is true.
export async function createSessionToken(user: { id: string; email: string }): Promise<string> {
  const secret = sessionSecret();
  if (!secret) throw new Error('SESSION_SECRET is not set');
  const payload = toBase64Url(encoder.encode(JSON.stringify({ id: user.id, email: user.email, exp: Date.now() + SESSION_MS })));
  const signature = await crypto.subtle.sign('HMAC', await hmacKey(secret), encoder.encode(payload));
  return `${payload}.${toBase64Url(signature)}`;
}

// The account in a token we signed that hasn't expired; null for anything else (missing, changed,
// expired, or signed with another secret). crypto.subtle.verify compares in constant time.
export async function readSession(token: string | undefined): Promise<Session | null> {
  const secret = sessionSecret();
  if (!secret || !token) return null;
  const [payload, signature] = token.split('.');
  const signatureBytes = fromBase64Url(signature ?? '');
  if (!payload || !signatureBytes) return null;
  if (!(await crypto.subtle.verify('HMAC', await hmacKey(secret), signatureBytes, encoder.encode(payload)))) return null;

  // Signed by us, so the shape is ours; check it anyway rather than trust a cast.
  const bytes = fromBase64Url(payload);
  if (!bytes) return null;
  try {
    const data: unknown = JSON.parse(decoder.decode(bytes));
    if (typeof data !== 'object' || data === null) return null;
    const { id, email, exp } = data as Record<string, unknown>;
    if (typeof id !== 'string' || typeof email !== 'string' || typeof exp !== 'number' || exp <= Date.now()) return null;
    return { id, email, expires: exp };
  } catch {
    return null;
  }
}

// Cookie settings shared by sign-in and sign-out. Secure only in production, so it also works on
// http://localhost.
export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};
