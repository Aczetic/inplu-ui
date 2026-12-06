// POST /api/apply  body { campaignId, email }  ->  backend POST /v0/campaigns/:id/apply { email }
// (eval-backend docs/ACCOUNTS.md, "Candidate invite emails and the careers-page link"). Public: a candidate on
// the careers-page link (/start?c=) asks for their invite code by email.
//
// 200 { ok: true } (the backend emails the code in the background) · 400 bad email · 404 unknown campaign ·
// 409 closed campaign · 429 { message, retryAfterSeconds } too many tries (per IP, per email, or the email cap).
// Only the email goes to the backend, with the admin key and the visitor's IP as X-Client-Ip (callBackend
// builds its headers from scratch; nothing the browser sent is forwarded).

import { callBackend, clientIp, isUuid, readFields, rejectForeignRequest, relayAuthAnswer } from '@/lib/live/backend';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;
  const { campaignId, email } = await readFields(request, ['campaignId', 'email']);
  if (!isUuid(campaignId)) return Response.json({ message: 'No campaign with this id.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return Response.json({ message: 'Enter a valid email address.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
  const upstream = await callBackend(`/v0/campaigns/${campaignId.toLowerCase()}/apply`, {
    method: 'POST',
    body: { email: email.toLowerCase() },
    clientIp: clientIp(request),
  });
  return relayAuthAnswer(upstream);
}
