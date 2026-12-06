// POST /api/apply  body { campaignId, name, email }  ->  backend POST /v0/campaigns/:id/apply { name, email }
// (eval-backend docs/ACCOUNTS.md, "Candidate invite emails and the careers-page link"). Public: a candidate on
// the careers-page link (/start?c=) asks for their invite code by email.
//
// 200 { ok: true, alreadyInvited, alreadyUsed, retryAfterSeconds? } (ApplyResult in src/lib/types.ts: whether the
// email already has an invite in the campaign; the backend emails the code in the background) · 400 bad name or email · 404 unknown campaign ·
// 409 closed campaign · 429 { message, retryAfterSeconds } too many tries (per IP, per email, or the email cap).
// Only the name and email go to the backend, with the admin key and the visitor's IP as X-Client-Ip (callBackend
// builds its headers from scratch; nothing the browser sent is forwarded).

import { checkPersonName } from '@/lib/account';
import { callBackend, clientIp, isUuid, readFields, rejectForeignRequest, relayAuthAnswer } from '@/lib/live/backend';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;
  const { campaignId, name, email } = await readFields(request, ['campaignId', 'name', 'email']);
  if (!isUuid(campaignId)) return Response.json({ message: 'No campaign with this id.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  // Required, with the backend's rules for names (src/lib/account.ts).
  const nameProblem = checkPersonName(name);
  if (nameProblem) return Response.json({ message: nameProblem }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return Response.json({ message: 'Enter a valid email address.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
  const upstream = await callBackend(`/v0/campaigns/${campaignId.toLowerCase()}/apply`, {
    method: 'POST',
    body: { name, email: email.toLowerCase() },
    clientIp: clientIp(request),
  });
  if (!upstream.ok) return relayAuthAnswer(upstream);

  // Only the known fields go back to the browser.
  const data: unknown = await upstream.json().catch(() => null);
  const answer = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  const wait = answer.retryAfterSeconds;
  return Response.json(
    {
      ok: true,
      alreadyInvited: answer.alreadyInvited === true,
      alreadyUsed: answer.alreadyUsed === true,
      ...(typeof wait === 'number' && wait > 0 ? { retryAfterSeconds: wait } : {}),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
