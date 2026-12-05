// Invite codes look like INV-7KQ2-M9XH: letters A–Z without I and O, digits 2–9. Case doesn't matter.
export const INVITE_CODE_PLACEHOLDER = 'INV-XXXX-XXXX';

const INVITE_CODE = /^INV-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;

/** The code in upper case if it is valid, otherwise null. */
export function normalizeInviteCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const code = raw.trim().toUpperCase();
  return INVITE_CODE.test(code) ? code : null;
}
