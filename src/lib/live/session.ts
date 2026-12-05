// The dashboard's sign-in: one shared password (DASHBOARD_PASSWORD) and a signed session cookie.
// Server-only: used by the session route (/api/session), the admin route (/api/admin) and src/proxy.ts.
// Uses Web Crypto only, so it runs in the proxy as well as in route handlers.
//
// The cookie holds "<expiry ms>.<signature>", where the signature is HMAC-SHA256 of the expiry with
// SESSION_SECRET. Nothing else is stored: there are no accounts yet, so a valid cookie just means
// "someone who knew the password signed in less than 7 days ago".

export const SESSION_COOKIE = 'inplu_session';
export const SESSION_DAYS = 7;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

const encoder = new TextEncoder();

// SESSION_SECRET must be long enough to resist guessing; a short one counts as not set.
function sessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

// Both values needed to sign in are set (the routes answer 503 otherwise).
export function sessionConfigured(): boolean {
  return Boolean(process.env.DASHBOARD_PASSWORD) && sessionSecret() !== null;
}

function hmacKey(secret: string) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

const toBase64Url = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

// True when `given` is the dashboard password. Compares SHA-256 digests byte by byte without stopping
// early, so the time taken doesn't reveal how much of the password was right.
export async function passwordMatches(given: string): Promise<boolean> {
  const expected = process.env.DASHBOARD_PASSWORD;
  if (!expected) return false;
  const [a, b] = await Promise.all([crypto.subtle.digest('SHA-256', encoder.encode(given)), crypto.subtle.digest('SHA-256', encoder.encode(expected))]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

// A new session token, valid for SESSION_DAYS. Call only when sessionConfigured() is true.
export async function createSessionToken(): Promise<string> {
  const secret = sessionSecret();
  if (!secret) throw new Error('SESSION_SECRET is not set');
  const expires = String(Date.now() + SESSION_MS);
  const signature = await crypto.subtle.sign('HMAC', await hmacKey(secret), encoder.encode(expires));
  return `${expires}.${toBase64Url(signature)}`;
}

// True for a token we signed that hasn't expired. crypto.subtle.verify compares in constant time.
export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  const secret = sessionSecret();
  if (!secret || !token) return false;
  const [expires, signature] = token.split('.');
  if (!/^\d{13}$/.test(expires ?? '') || Number(expires) <= Date.now()) return false;
  const bytes = fromBase64Url(signature ?? '');
  if (!bytes) return false;
  return crypto.subtle.verify('HMAC', await hmacKey(secret), bytes, encoder.encode(expires));
}

// Cookie settings shared by sign-in and sign-out. Secure only in production, so it also works on
// http://localhost.
export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};
