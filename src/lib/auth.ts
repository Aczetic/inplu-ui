// Sign-up, sign-in codes and sign-out, for the /login and /signup pages and the user menu
// (eval-backend docs/ACCOUNTS.md). With live data the calls go to the route handlers in src/app/api/auth/
// and src/app/api/session/, which set and clear the session cookie. With the mock there is no sign-in:
// the calls pretend to work, and any 6 digits are accepted as the code.

import { LIVE_DATA } from './live/mode';

// The code rules, as the backend applies them.
export const CODE_LENGTH = 6;
export const CODE_VALID_MINUTES = 10;
export const RESEND_SECONDS = 120; // a new code can be asked for 2 minutes after the last one

// Shown when a code was asked for less than 2 minutes ago (429): the earlier one still works.
export const ALREADY_SENT = 'We sent a code to this address a moment ago. Use that one, or ask for a new one when the timer runs out.';

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// What a call answered: ok, or a message to show (and, for "too soon", how long to wait).
export type AuthAnswer = { ok: true } | { ok: false; status: number; message: string; retryAfterSeconds?: number };

// Where to go after signing in: a dashboard page or a share link, from ?next=…. Anything else (another
// site, a malformed path) goes to the dashboard, so a crafted link can't send people elsewhere.
export function safeNext(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/dashboard';
  return raw.startsWith('/dashboard') || raw.startsWith('/share/accept') ? raw : '/dashboard';
}

// "/login" or "/signup", carrying ?next= along when it isn't the default.
export function authHref(page: '/login' | '/signup', next: string): string {
  return next === '/dashboard' ? page : `${page}?next=${encodeURIComponent(next)}`;
}

// "1:05"
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// When the backend couldn't send an email (502 the email service failed, 503 email isn't set up). Codes
// are emailed in the background, so this only applies to sharing a campaign (src/lib/live/api.ts).
export const EMAIL_NOT_SENT = 'We couldn’t send the email right now. Try again in a minute.';

type Kind = 'signup' | 'code' | 'verify';

// Plain words for each failure. For 502/503 the route handlers' own messages are shown instead (the
// backend couldn't be reached or isn't set up; they are already written for people).
const TOO_SOON = 'A code was sent a moment ago. Wait a little before asking for another.';
const MESSAGES: Record<Kind, Record<number, string>> = {
  signup: {
    400: 'Use letters, spaces and simple punctuation only.', // the backend refuses other characters in names
    429: TOO_SOON,
  },
  code: {
    400: 'Check your email address and try again.',
    429: TOO_SOON,
  },
  verify: {
    400: 'That code isn’t right, or it has expired. Check the email we sent, or ask for a new code.',
    429: 'Too many tries. Wait a little, then ask for a new code.',
  },
};

async function post(url: string, body: unknown, kind: Kind): Promise<AuthAnswer> {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' });
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => null)) as { message?: unknown; retryAfterSeconds?: unknown } | null;
    const fromServer = res.status === 502 || res.status === 503 ? data?.message : undefined;
    return {
      ok: false,
      status: res.status,
      message: (typeof fromServer === 'string' && fromServer) || MESSAGES[kind][res.status] || 'Something went wrong. Try again.',
      retryAfterSeconds: typeof data?.retryAfterSeconds === 'number' ? data.retryAfterSeconds : undefined,
    };
  } catch {
    return { ok: false, status: 0, message: 'The request didn’t go through. Check your connection and try again.' };
  }
}

// Pretend network latency for the mock, so the busy states show.
const pretend = (): Promise<AuthAnswer> => new Promise((resolve) => setTimeout(() => resolve({ ok: true }), 450));

// POST /api/auth/signup: creates the account if it is new and emails a code.
export function signUp(input: { email: string; name: string; company: string }): Promise<AuthAnswer> {
  return LIVE_DATA ? post('/api/auth/signup', input, 'signup') : pretend();
}

// POST /api/auth/code: emails a sign-in code. Same answer whether or not the account exists.
export function requestCode(email: string): Promise<AuthAnswer> {
  return LIVE_DATA ? post('/api/auth/code', { email }, 'code') : pretend();
}

// POST /api/auth/verify: checks the code and, when it's right, sets the session cookie.
export function verifyCode(email: string, code: string): Promise<AuthAnswer> {
  return LIVE_DATA ? post('/api/auth/verify', { email, code }, 'verify') : pretend();
}

// DELETE /api/session: clears the session cookie (nothing to clear with the mock). Marked as JSON, like
// every call to our route handlers, which refuse anything else.
export async function signOut(): Promise<void> {
  if (LIVE_DATA) await fetch('/api/session', { method: 'DELETE', headers: { 'Content-Type': 'application/json' } }).catch(() => null);
}
