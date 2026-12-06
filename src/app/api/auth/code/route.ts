// POST /api/auth/code  body { email }  ->  backend POST /auth/code (eval-backend docs/ACCOUNTS.md)
// Emails a sign-in code. The answer is the same whether or not the account exists, so the form doesn't
// reveal who has one. 200 { ok: true } · 429 { message, retryAfterSeconds } within 2 minutes of the last code.

import { callBackend, clientIp, readFields, rejectForeignRequest, relayAuthAnswer } from '@/lib/live/backend';

export async function POST(request: Request) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;
  const body = await readFields(request, ['email']);
  return relayAuthAnswer(await callBackend('/auth/code', { method: 'POST', body, clientIp: clientIp(request) }));
}
