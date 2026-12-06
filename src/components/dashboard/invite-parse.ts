// Turns pasted text or a CSV file into a list of candidates to invite. Runs in the browser only.
// Names are optional; when given they're sent as candidateName (eval-backend docs/ACCOUNTS.md "Round 2").

import { checkPersonName } from '@/lib/account';

export type Entry = { email: string; name?: string };

export const EMAIL_RE = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/;

const clean = (s: string) => s.trim().replace(/^["'<(]+|[">)'.]+$/g, '').trim();

// One candidate per line (or between commas or semicolons): "Jane Doe <jane@x.com>", "Jane Doe jane@x.com" or
// just "jane@x.com". Several bare addresses on one line, separated by spaces, work too.
export function parseText(text: string): Entry[] {
  const out: Entry[] = [];
  for (const chunk of text.split(/[\n,;]+/)) {
    const part = chunk.trim();
    if (!part) continue;
    const angle = part.match(/^(.*)<([^>]+)>\s*$/);
    if (angle) {
      const name = clean(angle[1]);
      out.push({ email: clean(angle[2]).toLowerCase(), name: name || undefined });
      continue;
    }
    const tokens = part.split(/\s+/).map(clean).filter(Boolean);
    const addresses = tokens.filter((t) => t.includes('@'));
    // One address and some words: the words are the name.
    if (addresses.length === 1 && tokens.length > 1) {
      const name = tokens.filter((t) => !t.includes('@')).join(' ');
      out.push({ email: addresses[0].toLowerCase(), name });
      continue;
    }
    for (const token of tokens) out.push({ email: token.toLowerCase() });
  }
  return out;
}

// A small CSV reader: quoted fields, escaped quotes, commas or semicolons.
function csvRows(text: string): string[][] {
  const delimiter = (text.split('\n')[0].match(/;/g)?.length ?? 0) > (text.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim()));
}

// Picks the column that holds the most email addresses, and a name column from the header if there is one.
export function parseCsv(text: string): { entries: Entry[]; emailColumn: string | null; nameColumn: string | null } {
  const rows = csvRows(text.replace(/^﻿/, ''));
  if (rows.length === 0) return { entries: [], emailColumn: null, nameColumn: null };
  const width = Math.max(...rows.map((r) => r.length));
  let emailCol = -1;
  let best = 0;
  for (let c = 0; c < width; c++) {
    const hits = rows.filter((r) => EMAIL_RE.test((r[c] ?? '').trim())).length;
    if (hits > best) {
      best = hits;
      emailCol = c;
    }
  }
  if (emailCol < 0) return { entries: [], emailColumn: null, nameColumn: null };

  const hasHeader = !EMAIL_RE.test((rows[0][emailCol] ?? '').trim());
  const header = hasHeader ? rows[0].map((h) => h.trim()) : [];
  const lower = header.map((h) => h.toLowerCase());
  const nameCol = lower.findIndex((h) => /^(full ?name|name|candidate|candidate name)$/.test(h));
  const firstCol = lower.findIndex((h) => /^first ?name$/.test(h));
  const lastCol = lower.findIndex((h) => /^(last ?name|surname)$/.test(h));

  const body = hasHeader ? rows.slice(1) : rows;
  const entries = body
    .map((r) => {
      const email = clean(r[emailCol] ?? '').toLowerCase();
      let name: string | undefined;
      if (nameCol >= 0) name = r[nameCol]?.trim();
      else if (firstCol >= 0) name = [r[firstCol], lastCol >= 0 ? r[lastCol] : ''].map((s) => s?.trim()).filter(Boolean).join(' ');
      return { email, name: name || undefined };
    })
    .filter((e) => e.email);

  const nameColumn = nameCol >= 0 ? header[nameCol] : firstCol >= 0 ? [header[firstCol], lastCol >= 0 ? header[lastCol] : null].filter(Boolean).join(' + ') : null;
  return { entries, emailColumn: hasHeader ? header[emailCol] : `column ${emailCol + 1}`, nameColumn };
}

export type Checked = Entry & { state: 'ok' | 'invalid' | 'badName' | 'duplicate' | 'invited' };

// Marks invalid addresses, names the backend wouldn't accept (src/lib/account.ts), repeats within the list,
// and people who already have an open invite.
export function checkEntries(entries: Entry[], openInviteEmails: Set<string>): Checked[] {
  const seen = new Set<string>();
  return entries.map((e) => {
    if (!EMAIL_RE.test(e.email)) return { ...e, state: 'invalid' };
    if (e.name && checkPersonName(e.name)) return { ...e, state: 'badName' };
    if (seen.has(e.email)) return { ...e, state: 'duplicate' };
    seen.add(e.email);
    if (openInviteEmails.has(e.email)) return { ...e, state: 'invited' };
    return { ...e, state: 'ok' };
  });
}
