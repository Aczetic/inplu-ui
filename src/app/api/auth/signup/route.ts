// POST /api/auth/signup  body { email, name, company }  ->  backend POST /auth/signup (eval-backend docs/ACCOUNTS.md)
// Creates the account if it is new and emails a 6-digit code. 200 { ok: true }; otherwise the backend's
// status with { message, retryAfterSeconds? }.

import { callBackend, clientIp, readFields, rejectForeignRequest, relayAuthAnswer } from '@/lib/live/backend';

export async function POST(request: Request) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;
  const body = await readFields(request, ['email', 'name', 'company']);
  return relayAuthAnswer(await callBackend('/auth/signup', { method: 'POST', body, clientIp: clientIp(request) }));
}
