'use client';

import { Check, FileSpreadsheet, Info, Loader2, Mail, MoreHorizontal, RotateCw, Send, Upload, UserPlus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { canEditCampaign, canEditInvite, roleSuggestions } from '@/lib/account';
import { closedReason } from '@/lib/campaign';
import { api } from '@/lib/api';
import { LIVE_DATA } from '@/lib/live/mode';
import { inviteStage, plural } from '@/lib/stage';
import type { Campaign, CreatedInvite, InviteRow } from '@/lib/types';
import { formatDateTime, timeAgo } from '@/lib/wording';
import { formatCountdown } from '@/lib/auth';
import { CopyButton } from './copy-button';
import { checkEntries, parseCsv, parseText, type Checked, type Entry } from './invite-parse';
import { FadeIn, StaggerItem, StaggerList } from './motion';
import { EmptyState, PageHeader, Panel } from './page-header';
import { displayName, StageBadge, StatusBadge } from './status';
import { invalidate, useCampaigns, useInvites, useMe } from './use-data';
import { useResendWait } from './use-resend-wait';
import { useSettled } from './use-settled';

// Why campaigns are missing from the picker, as counted words: "2 expired, 1 past its end date, 1 you can only view".
// The first reason that applies is the one counted (src/lib/campaign.ts, then the account's role).
function whyNotListed(campaigns: Campaign[]): string {
  const counts = { closed: 0, expired: 0, full: 0, viewer: 0 };
  for (const c of campaigns) {
    const why = closedReason(c) ?? (canEditCampaign(c.access) ? null : 'viewer');
    if (why) counts[why]++;
  }
  const parts = [
    counts.closed && `${counts.closed} expired`,
    counts.expired && `${counts.expired} past ${counts.expired === 1 ? 'its' : 'their'} end date`,
    counts.full && `${counts.full} full`,
    counts.viewer && `${counts.viewer} you can only view`,
  ].filter(Boolean);
  return parts.join(', ');
}

// The campaign picker's value for "no campaign" (mock only: with live data an account sees only the
// invites inside its campaigns, so every invite needs one).
const NO_CAMPAIGN = 'none';

// The backend emails each new invite its code (eval-backend docs/ACCOUNTS.md, "Candidate invite emails and
// the careers-page link"); each created invite says whether it was emailed, and the page says "sent" only
// for those. The mock answers the same way without sending anything.

const errorText = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

// An invite still lets the candidate in: not revoked, submitted or expired.
const isOpen = (inv: InviteRow) => !['revoked', 'expired', 'report', 'failed', 'analysing', 'submitted'].includes(inviteStage(inv).key);

export function Invites() {
  const { invites, loading } = useInvites();
  const { me } = useMe();
  const { campaigns } = useCampaigns(); // the account's role in each, for the row actions
  const [created, setCreated] = useState<CreatedInvite[] | null>(null);
  // How long invites last is the account's setting (Settings > Invites).
  const validity = me ? (
    <>
      {' '}
      Each invite has its own code and stays valid for {plural(me.inviteTtlDays, 'day')} (
      <Link href="/dashboard/settings" className="underline underline-offset-4 hover:text-foreground">
        change
      </Link>
      ).
    </>
  ) : (
    ' Each invite has its own code.'
  );

  return (
    <FadeIn className="space-y-6">
      <PageHeader title="Invites" description={<>Invite candidates by email.{validity}</>} />

      <AnimatePresence mode="wait" initial={false}>
        {created ? (
          <motion.div key="done" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
            <Created rows={created} onMore={() => setCreated(null)} />
          </motion.div>
        ) : (
          <motion.div key="form" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
            <InviteForm invites={invites} accountRoles={me?.roles ?? []} onCreated={setCreated} />
          </motion.div>
        )}
      </AnimatePresence>

      <SentInvites invites={invites} loading={loading} campaigns={campaigns} />
    </FadeIn>
  );
}

/* ---------- The form ---------- */

const STATE_LABEL: Record<Checked['state'], { text: string; tone: 'green' | 'red' | 'amber' | 'neutral' }> = {
  ok: { text: 'Ready', tone: 'green' },
  invalid: { text: 'Not an email address', tone: 'red' },
  badName: { text: 'Name not accepted', tone: 'red' },
  duplicate: { text: 'Listed twice', tone: 'amber' },
  invited: { text: 'Already has an open invite', tone: 'amber' },
};

function InviteForm({
  invites,
  accountRoles,
  onCreated,
}: {
  invites: InviteRow[];
  accountRoles: string[];
  onCreated: (rows: CreatedInvite[]) => void;
}) {
  const [text, setText] = useState('');
  // The preview checks the addresses once typing pauses (or on blur, or when a separator is typed), so a
  // half-typed address is never flagged as invalid.
  const [settledText, settleText] = useSettled(text);
  const [csv, setCsv] = useState<{ file: string; entries: Entry[]; note: string } | null>(null);
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  const [role, setRole] = useState(''); // typed only for "No campaign" (mock); a campaign brings its own role
  const [campaignId, setCampaignId] = useState(LIVE_DATA ? '' : NO_CAMPAIGN);
  const [sending, setSending] = useState(false);

  // Campaigns: loaded with the page, and fetched again each time the picker opens, so one created in
  // another tab shows up without a reload. The newer of the two lists wins.
  const { campaigns: loadedCampaigns, loading: campaignsLoading, loadedAt } = useCampaigns();
  const [fetched, setFetched] = useState<{ at: number; list: Campaign[] } | null>(null);
  const [refresh, setRefresh] = useState<'idle' | 'checking' | 'failed'>('idle');
  const refreshing = refresh === 'checking';
  const campaigns = fetched && fetched.at > loadedAt ? fetched.list : loadedCampaigns;
  // Only campaigns that take new candidates (not expired, past their end date or full: src/lib/campaign.ts) and
  // where this account may invite (editor or above: src/lib/account.ts).
  const openCampaigns = campaigns.filter((c) => closedReason(c) === null && canEditCampaign(c.access));
  const campaign = campaignId === NO_CAMPAIGN ? undefined : campaigns.find((c) => c.id === campaignId);

  function onPickerOpen(open: boolean) {
    if (!open) return;
    setRefresh('checking');
    api
      .listCampaigns()
      .then((list) => {
        setFetched({ at: Date.now(), list });
        setRefresh('idle');
      })
      .catch(() => setRefresh('failed'));
  }

  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Suggestions for "No campaign": the account's roles (Settings > Roles), then roles already in use.
  const roles = useMemo(() => roleSuggestions(accountRoles, [...campaigns.map((c) => c.role), ...invites.map((i) => i.role)]), [accountRoles, campaigns, invites]);
  const openEmails = useMemo(() => new Set(invites.filter(isOpen).map((i) => i.candidateEmail.toLowerCase())), [invites]);

  // The CSV rows and the typed addresses, checked; `source` is the typed text to use.
  const checkAll = (source: string) =>
    checkEntries([...(csv?.entries ?? []), ...parseText(source)], openEmails)
      .map((c, i) => ({ ...c, index: i }))
      .filter((c) => !removed.has(c.index));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const checked = useMemo(() => checkAll(settledText), [csv, settledText, openEmails, removed]);

  const ready = checked.filter((c) => c.state === 'ok');
  const skipped = checked.length - ready.length;
  const typing = text !== settledText;

  async function readFile(file: File) {
    if (file.size > 2_000_000) {
      toast.error('That file is over 2 MB. Split it into smaller files.');
      return;
    }
    const content = await file.text();
    const parsed = parseCsv(content);
    if (parsed.entries.length === 0) {
      toast.error(`No email addresses found in ${file.name}.`);
      return;
    }
    setRemoved(new Set());
    setCsv({
      file: file.name,
      entries: parsed.entries,
      note: `${plural(parsed.entries.length, 'row')} · emails from ${parsed.emailColumn}${parsed.nameColumn ? `, names from ${parsed.nameColumn}` : ''}`,
    });
  }

  async function send() {
    if (!campaignId) {
      toast.error('Choose the campaign these candidates are applying to.');
      document.getElementById('invite-campaign')?.focus();
      return;
    }
    if (campaignId !== NO_CAMPAIGN && !campaign) {
      toast.error('That campaign isn’t in your list any more. Choose another one.');
      return;
    }
    // The campaign's role; a typed one only without a campaign.
    const inviteRole = campaign ? campaign.role : role.trim();
    if (!inviteRole) {
      toast.error('Enter the role these candidates are applying for.');
      document.getElementById('invite-role')?.focus();
      return;
    }
    // Check what's in the box now, even if the preview hasn't caught up with the last keystrokes.
    const toSend = checkAll(text).filter((c) => c.state === 'ok');
    settleText(text);
    if (toSend.length === 0) return;
    setSending(true);
    try {
      const rows = await api.createInvites({
        invitees: toSend.map((r) => ({ email: r.email, name: r.name })),
        role: inviteRole,
        campaignId: campaign?.id,
      });
      const notEmailed = rows.filter((r) => !r.emailed).length;
      toast.success(createdTitle(rows), {
        description: notEmailed ? `${notEmailed} not emailed: send their codes yourself.` : `For the ${inviteRole} role.`,
      });
      invalidate();
      setText('');
      settleText('');
      setCsv(null);
      setRemoved(new Set());
      onCreated(rows);
    } catch (err) {
      toast.error(errorText(err, "The invites couldn't be created. Try again."));
    } finally {
      setSending(false);
    }
  }

  return (
    <Panel bodyClassName="grid gap-6 p-4 sm:p-5 lg:grid-cols-2">
      <div className="min-w-0 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="invite-emails">Candidates</Label>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const f = e.dataTransfer.files[0];
              if (f) readFile(f);
            }}
            className={cn('rounded-lg transition-shadow', dragging && 'ring-2 ring-ring')}
          >
            <Textarea
              id="invite-emails"
              value={text}
              onChange={(e) => {
                const value = e.target.value;
                setText(value);
                setRemoved(new Set());
                // A separator ends an address: check what came before it now.
                if (/[\n,;]\s*$/.test(value)) settleText(value);
              }}
              onBlur={() => settleText(text)}
              placeholder={'Jordan Reyes <jordan@example.com>\nana@example.com'}
              className="min-h-32 font-mono text-[13px]"
              aria-describedby="invite-emails-help"
            />
          </div>
          <p id="invite-emails-help" className="text-xs text-muted-foreground">
            One per line: Name &lt;email&gt;, or just the email. You can also drop a CSV file with a name column here.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv,text/plain"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) readFile(f);
              e.target.value = '';
            }}
          />
          <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload />
            Upload CSV
          </Button>
          {csv && (
            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-md border bg-muted/40 py-0.5 pr-0.5 pl-2 text-xs">
              <FileSpreadsheet className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="truncate font-medium">{csv.file}</span>
              <span className="hidden truncate text-muted-foreground sm:inline">{csv.note}</span>
              <Button variant="ghost" size="icon-xs" aria-label={`Remove ${csv.file}`} onClick={() => setCsv(null)}>
                <X />
              </Button>
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="invite-campaign">Campaign</Label>
          <Select value={campaignId} onValueChange={setCampaignId} onOpenChange={onPickerOpen} disabled={campaignsLoading}>
            <SelectTrigger id="invite-campaign" className="w-full min-w-0">
              <SelectValue placeholder={campaignsLoading ? 'Loading campaigns' : 'Choose a campaign'} />
            </SelectTrigger>
            {/* Opens below the trigger (popper), and the refresh status is a fixed row under the items that
                never comes and goes: rows moving under the pointer while it opens made the release pick a campaign. */}
            <SelectContent position="popper">
              {!LIVE_DATA && <SelectItem value={NO_CAMPAIGN}>No campaign</SelectItem>}
              {openCampaigns.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  <span className="truncate">{c.name}</span>
                </SelectItem>
              ))}
              <div className="flex min-h-7 items-center gap-2 px-2 text-xs text-muted-foreground" role="status">
                {refreshing && <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden />}
                {refreshing
                  ? 'Checking for new campaigns'
                  : refresh === 'failed'
                    ? 'Couldn’t check for new campaigns. Showing the last list.'
                    : LIVE_DATA && openCampaigns.length === 0
                      ? 'No open campaigns.'
                      : 'Up to date.'}
              </div>
            </SelectContent>
          </Select>
          {!campaignsLoading && !refreshing && openCampaigns.length === 0 && (LIVE_DATA || campaigns.length > 0) && (
            <p className="text-xs text-pretty text-muted-foreground">
              {campaigns.length > 0 ? `None of your campaigns take new candidates right now: ${whyNotListed(campaigns)}. ` : 'You need an open campaign where you can invite candidates. '}
              <Link href="/dashboard/campaigns/new" className="text-foreground underline underline-offset-4">
                Create one
              </Link>
              {campaigns.length > 0 && ', or change one on its page.'}
            </p>
          )}
        </div>

        {campaign ? (
          // The campaign defines the role; it's sent with the invites.
          <p className="text-sm">
            <span className="text-muted-foreground">Role:</span> <span className="font-medium">{campaign.role}</span>
            <span className="text-muted-foreground">, from the campaign</span>
          </p>
        ) : campaignId === NO_CAMPAIGN ? (
          <div className="space-y-1.5">
            <Label htmlFor="invite-role">Role</Label>
            <Input id="invite-role" list="invite-roles" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Backend Engineer" autoComplete="off" />
            <datalist id="invite-roles">
              {roles.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </div>
        ) : null}

        <div className="flex gap-2.5 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <p>
            Each candidate gets an email with their invite code and a link to the downloads page, which explains how to install the plugin and choose which
            sessions to share.
          </p>
        </div>
      </div>

      <div className="flex min-w-0 flex-col">
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <span className="text-sm font-medium">Preview</span>
          {checked.length > 0 && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {ready.length} ready{skipped > 0 && ` · ${skipped} skipped`}
            </span>
          )}
        </div>
        <div className="min-h-40 flex-1 overflow-hidden rounded-lg border">
          {checked.length === 0 ? (
            <EmptyState icon={<Mail />} title="No addresses yet" className="h-full py-8">
              Paste addresses or upload a CSV to check them here before sending.
            </EmptyState>
          ) : (
            <ul className="max-h-80 divide-y overflow-y-auto" aria-label="Addresses to invite">
              <AnimatePresence initial={false}>
                {checked.map((c) => {
                  const s = STATE_LABEL[c.state];
                  return (
                    <motion.li
                      key={`${c.index}-${c.email}`}
                      layout="position"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.15 }}
                      className="flex items-center gap-3 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className={cn('truncate font-mono text-[13px]', c.state !== 'ok' && 'text-muted-foreground', c.state === 'invalid' && 'line-through')}>{c.email}</p>
                        {c.name && <p className="truncate text-xs text-muted-foreground">{c.name}</p>}
                      </div>
                      <StatusBadge tone={s.tone} className="hidden sm:inline-flex">
                        {s.text}
                      </StatusBadge>
                      <span className="text-xs text-muted-foreground sm:hidden">{c.state === 'ok' ? '' : s.text}</span>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Remove ${c.email}`}
                        onClick={() => setRemoved((prev) => new Set(prev).add(c.index))}
                      >
                        <X />
                      </Button>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          )}
        </div>
        <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">{skipped > 0 ? 'Skipped addresses are not sent.' : ' '}</p>
          <Button onClick={send} disabled={(ready.length === 0 && !typing) || sending} className="sm:min-w-36">
            {sending ? <RotateCw className="animate-spin" /> : <Send />}
            {sending ? 'Sending' : ready.length ? `Send ${plural(ready.length, 'invite')}` : 'Send invites'}
          </Button>
        </div>
      </div>
    </Panel>
  );
}

/* ---------- After sending ---------- */

// "3 invites sent" when every one was emailed; otherwise how many were created and how many emailed.
function createdTitle(rows: CreatedInvite[]): string {
  const emailed = rows.filter((r) => r.emailed).length;
  if (emailed === rows.length) return `${plural(rows.length, 'invite')} sent`;
  if (emailed === 0) return `${plural(rows.length, 'invite')} created, not emailed`;
  return `${plural(rows.length, 'invite')} created, ${emailed} emailed`;
}

function Created({ rows, onMore }: { rows: CreatedInvite[]; onMore: () => void }) {
  const all = rows.map((r) => `${r.candidateEmail}\t${r.code}`).join('\n');
  const notEmailed = rows.filter((r) => !r.emailed);
  const downloadsLink = `${typeof window === 'undefined' ? '' : window.location.origin}/start`;
  return (
    <Panel bodyClassName="p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <motion.span
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 400, damping: 20 }}
            className="grid size-9 shrink-0 place-items-center rounded-full bg-success/15 text-success"
          >
            <Check className="size-4" />
          </motion.span>
          <div>
            <h2 className="font-medium">{createdTitle(rows)}</h2>
            <p className="text-sm text-muted-foreground">
              {notEmailed.length === 0
                ? 'Each candidate has an email with their code and a link to the downloads page. The codes are below if you need to share one another way.'
                : `${notEmailed.length === rows.length ? 'None of them were' : `${notEmailed.length} of them weren’t`} emailed (no email address, or the hourly email limit was reached). Send those candidates their code below with a link to the downloads page: ${downloadsLink}.`}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <CopyButton value={all} label="Copy all codes" className="h-8 px-2.5 text-sm">
            Copy all
          </CopyButton>
          <Button size="sm" variant="outline" onClick={onMore}>
            <UserPlus />
            Invite more
          </Button>
        </div>
      </div>
      <StaggerList className="mt-4 divide-y rounded-lg border">
        {rows.map((r) => (
          <StaggerItem key={r.id} className="flex items-center gap-3 px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{displayName(r)}</p>
              <p className="truncate text-xs text-muted-foreground">{r.candidateEmail}</p>
            </div>
            {!r.emailed && (
              <StatusBadge tone="amber" className="shrink-0">
                Not emailed
              </StatusBadge>
            )}
            <code className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-xs tabular-nums">{r.code}</code>
            <CopyButton value={r.code} label={`Copy code for ${r.candidateEmail}`} />
          </StaggerItem>
        ))}
      </StaggerList>
    </Panel>
  );
}

/* ---------- Sent invites ---------- */

// Resend and Revoke only for editors and above in the invite's campaign; anyone can open the candidate.
function InviteActions({
  inv,
  busy,
  canEdit,
  onResend,
  onRevoke,
}: {
  inv: InviteRow;
  busy: boolean;
  canEdit: boolean;
  onResend: (inv: InviteRow) => void;
  onRevoke: (inv: InviteRow) => void;
}) {
  const open = isOpen(inv);
  const wait = useResendWait(inv.lastEmailedAt); // the invite email goes out at most once per 2 minutes
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${inv.candidateEmail}`} disabled={busy}>
          {busy ? <RotateCw className="animate-spin" /> : <MoreHorizontal />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/dashboard/candidates/${inv.id}`}>Open candidate</Link>
        </DropdownMenuItem>
        {canEdit && (
          <>
            <DropdownMenuItem disabled={!open || !inv.candidateEmail || wait > 0} onSelect={() => onResend(inv)} className="whitespace-nowrap tabular-nums">
              <Send />
              {open && wait > 0 ? `Resend in ${formatCountdown(wait)}` : 'Resend invite'}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!open} variant="destructive" onSelect={() => onRevoke(inv)}>
              <X />
              Revoke
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}


function SentInvites({ invites, loading, campaigns }: { invites: InviteRow[]; loading: boolean; campaigns: Campaign[] }) {
  const [revoking, setRevoking] = useState<InviteRow | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const rows = useMemo(() => [...invites].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)), [invites]);

  async function resend(inv: InviteRow) {
    setBusy(inv.id);
    try {
      await api.resendInvite(inv.id);
      toast.success(`Invite email sent again to ${inv.candidateEmail}`);
    } catch (err) {
      toast.error(errorText(err, "The invite couldn't be sent again."));
    } finally {
      // Either way, reload: lastEmailedAt restarts the countdown, and the timeline gains "Invite email sent again".
      invalidate();
      setBusy(null);
    }
  }

  async function revoke(inv: InviteRow) {
    setBusy(inv.id);
    try {
      await api.revokeInvite(inv.id);
      toast.success(`Invite for ${inv.candidateEmail} revoked`);
      setRevoking(null);
      invalidate();
    } catch (err) {
      toast.error(errorText(err, "The invite couldn't be revoked."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Panel
      title="Sent invites"
      action={!loading && <span className="text-xs text-muted-foreground tabular-nums">{plural(rows.length, 'invite')}</span>}
    >
      {loading ? (
        <div className="divide-y">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="hidden h-4 w-28 sm:block" />
              <Skeleton className="ml-auto h-5 w-24 rounded-full" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon={<Mail />} title="No invites sent yet">
          Invites you send appear here, with their code and where each candidate is.
        </EmptyState>
      ) : (
        <>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Candidate</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sent</TableHead>
                  <TableHead className="w-12 pr-4">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="max-w-60 pl-4">
                      <p className="truncate font-medium">{displayName(inv)}</p>
                      <p className="truncate text-xs text-muted-foreground">{inv.candidateEmail}</p>
                    </TableCell>
                    <TableCell className="max-w-40 truncate text-muted-foreground">{inv.role}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-0.5">
                        <code className={cn('font-mono text-xs tabular-nums', !isOpen(inv) && 'text-muted-foreground')} title={isOpen(inv) ? undefined : 'This code no longer lets the candidate in'}>
                          {inv.code}
                        </code>
                        <CopyButton value={inv.code} label={`Copy code for ${inv.candidateEmail}`} />
                      </span>
                    </TableCell>
                    <TableCell>
                      <StageBadge stage={inviteStage(inv)} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      <time dateTime={inv.createdAt} title={formatDateTime(inv.createdAt)}>
                        {timeAgo(inv.createdAt)}
                      </time>
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <InviteActions inv={inv} busy={busy === inv.id} canEdit={canEditInvite(inv.campaignId, campaigns)} onResend={resend} onRevoke={setRevoking} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="divide-y md:hidden">
            {rows.map((inv) => (
              <li key={inv.id} className="space-y-2 px-4 py-3">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{displayName(inv)}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {inv.candidateEmail} · {inv.role} · sent {timeAgo(inv.createdAt)}
                    </p>
                  </div>
                  <InviteActions inv={inv} busy={busy === inv.id} canEdit={canEditInvite(inv.campaignId, campaigns)} onResend={resend} onRevoke={setRevoking} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StageBadge stage={inviteStage(inv)} />
                  <span className="inline-flex items-center gap-0.5">
                    <code className="font-mono text-xs">{inv.code}</code>
                    <CopyButton value={inv.code} label={`Copy code for ${inv.candidateEmail}`} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <Dialog open={revoking !== null} onOpenChange={(o) => !o && setRevoking(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke this invite?</DialogTitle>
            <DialogDescription>
              {revoking?.candidateEmail}&rsquo;s code stops working straight away, and they can&rsquo;t share any more sessions. This can&rsquo;t be undone; to let them
              continue, send a new invite.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Keep invite</Button>
            </DialogClose>
            <Button variant="destructive" disabled={busy === revoking?.id} onClick={() => revoking && revoke(revoking)}>
              {busy === revoking?.id && <RotateCw className="animate-spin" />}
              Revoke invite
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
