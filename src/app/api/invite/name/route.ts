// POST /api/invite/name  body { code, name }  ->  backend POST /v0/invites/:code/name { name }
// (eval-backend docs/ACCOUNTS.md, "Round 2, phase 1"). Public: the downloads page asks the candidate's name
// when their invite has none.
//
// 200 { ok: true } · 400 bad code or name · 404 unknown code · 409 the invite is completed, expired or revoked ·
// 429 { message, retryAfterSeconds } too many tries. Only the name goes to the backend, with the admin key and
// the visitor's IP as X-Client-Ip (callBackend builds its headers from scratch; nothing the browser sent is
// forwarded).

import { normalizeInviteCode } from '@/components/marketing/invite-code';
import { checkPersonName } from '@/lib/account';
import { callBackend, clientIp, readFields, rejectForeignRequest, relayAuthAnswer } from '@/lib/live/backend';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(request: Request) {
  const rejected = rejectForeignRequest(request);
  if (rejected) return rejected;
  const fields = await readFields(request, ['code', 'name']);
  const code = normalizeInviteCode(fields.code);
  if (!code) return Response.json({ message: 'That isn’t a valid invite code.' }, { status: 400, headers: NO_STORE });
  // The backend's rules for names (src/lib/account.ts), checked here first so a bad one never leaves.
  const problem = checkPersonName(fields.name);
  if (problem) return Response.json({ message: problem }, { status: 400, headers: NO_STORE });

  const upstream = await callBackend(`/v0/invites/${encodeURIComponent(code)}/name`, {
    method: 'POST',
    body: { name: fields.name },
    clientIp: clientIp(request),
  });
  return relayAuthAnswer(upstream);
}
