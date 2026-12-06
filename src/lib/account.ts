// The rules for an account's settings (PATCH /admin/me, eval-backend docs/ACCOUNTS.md "Account settings"),
// as the backend applies them. Both data sources check an update here first, so the Settings page shows a
// plain message instead of the backend's generic 400.

import { EMAIL_PATTERN } from './auth';
import type { AccountUpdate } from './types';

export const NAME_MAX = 100; // name and company, like sign-up
export const WEBSITE_MAX = 200;
export const INVITE_TTL_MIN = 1;
export const INVITE_TTL_MAX = 60;
export const ROLE_MAX_LENGTH = 80;
export const ROLES_MAX = 30;

// Names and companies go into emails to other people: no links, line breaks, < or > (same as sign-up).
const NOT_PLAIN = /[\r\n<>]|https?|www\.|:\/\//i;

function plainText(value: string, what: string): string | null {
  const text = value.trim();
  if (!text) return `Enter ${what}.`;
  if (text.length > NAME_MAX) return `Keep ${what} under ${NAME_MAX} characters.`;
  if (NOT_PLAIN.test(text)) return `${what.charAt(0).toUpperCase() + what.slice(1)} can’t contain links, line breaks, < or >.`;
  return null;
}

// The first problem with an update, as a sentence for people, or null when it's fine.
export function checkAccountUpdate(update: AccountUpdate): string | null {
  if (update.name !== undefined) {
    const problem = plainText(update.name, 'your name');
    if (problem) return problem;
  }
  if (update.company !== undefined) {
    const problem = plainText(update.company, 'your company');
    if (problem) return problem;
  }
  if (update.website) {
    let url: URL | null = null;
    try {
      url = new URL(update.website.trim());
    } catch {
      url = null;
    }
    // http(s) with a domain name (a dot, not localhost), like the backend.
    const domain = url && (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.includes('.') && !url.hostname.endsWith('localhost');
    if (!domain) return 'Enter the website as a full address, like https://yourcompany.com.';
    if (update.website.trim().length > WEBSITE_MAX) return `Keep the website under ${WEBSITE_MAX} characters.`;
  }
  if (update.replyTo && !EMAIL_PATTERN.test(update.replyTo)) return 'Enter a valid reply-to email address.';
  if (update.inviteTtlDays !== undefined) {
    const days = update.inviteTtlDays;
    if (!Number.isInteger(days) || days < INVITE_TTL_MIN || days > INVITE_TTL_MAX) return `Enter a number of days from ${INVITE_TTL_MIN} to ${INVITE_TTL_MAX}.`;
  }
  if (update.roles !== undefined) {
    if (update.roles.length > ROLES_MAX) return `Keep the list to ${ROLES_MAX} roles or fewer.`;
    for (const role of update.roles) {
      const problem = checkRole(role);
      if (problem) return problem;
    }
  }
  return null;
}

// One suggested role. Roles follow the same text rules as names, because a suggested role becomes a
// campaign's role, which goes into emails.
export function checkRole(role: string): string | null {
  const text = role.trim();
  if (!text || text.length > ROLE_MAX_LENGTH) return `Each role needs 1 to ${ROLE_MAX_LENGTH} characters.`;
  if (NOT_PLAIN.test(text)) return 'Roles can’t contain links, line breaks, < or >.';
  return null;
}

// The roles as the backend stores them: trimmed, without repeats ignoring case (the first spelling stays).
export function cleanRoles(roles: string[]): string[] {
  return roleSuggestions(roles, []);
}

// Role suggestions for the Invites and New campaign forms: the account's own list first, then roles
// already in use, without duplicates (case-insensitive).
export function roleSuggestions(accountRoles: string[], inUse: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const role of [...accountRoles, ...[...inUse].sort((a, b) => a.localeCompare(b))]) {
    const key = role.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(role.trim());
  }
  return out;
}
