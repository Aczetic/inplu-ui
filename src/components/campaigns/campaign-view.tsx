'use client';

// One campaign: its embed link (for the careers page), the Monitor counts with its end date and candidate limit,
// its candidates ranked by overall score, and the rubric it is scored on (rubric-editor.tsx: owners and admins
// change weights, remove dimensions and add their own). Candidates with a report come first,
// best first; the rest follow by stage. Owners and admins can also invite team members, expire or reopen it, and
// change the end date and limit (eval-backend docs/ACCOUNTS.md "Team roles" and "Round 2, phase 2";
// src/lib/account.ts, src/lib/campaign.ts); editors and viewers don't see those controls. Only the owner (the
// account that created it) can delete it, with everything in it.
import { AlertTriangle, ArrowLeft, BriefcaseBusiness, CalendarClock, CircleCheck, Hourglass, Info, Loader2, Lock, LockOpen, Pencil, Send, Sparkles, Trash2, UserRound, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { CopyButton } from '@/components/dashboard/copy-button';
import { KpiCard } from '@/components/dashboard/kpi-card';
import { FadeIn, StaggerItem, StaggerList } from '@/components/dashboard/motion';
import { EmptyState, Panel } from '@/components/dashboard/page-header';
import { DecisionBadge, displayName, HygieneBadge, IsolationBadge, Score, StageBadge } from '@/components/dashboard/status';
import { invalidate, useCampaign, useInvites } from '@/components/dashboard/use-data';
import { AskAi } from '@/components/dashboard/ask-ai';
import { DeleteCampaignDialog } from '@/components/dashboard/delete-dialogs';
import { canAdminCampaign, canDeleteCampaign, SHARE_ROLES } from '@/lib/account';
import { aiFilterRows, type ActiveAiFilter } from '@/lib/ai-filter';
import { api } from '@/lib/api';
import { closedReason, seatsTaken } from '@/lib/campaign';
import { inviteStage, plural, type Stage } from '@/lib/stage';
import type { Campaign, CampaignLimitsUpdate, CampaignStatus, InviteRow, ShareRole } from '@/lib/types';
import { CAMPAIGN_CLOSED_NOTE, formatDate } from '@/lib/wording';
import { CampaignStatusBadge, dimensionsLabel, endDateLabel, limitLabel, sharedWithYou } from './campaign-parts';
import { draftFrom, LimitsFields, readDraft, type LimitsDraft } from './limits-fields';
import { RubricEditor } from './rubric-editor';

type Row = { inv: InviteRow; stage: Stage; score: number | null; rank?: number; reason?: string }; // reason: from Ask AI

// Ranked: a finished report's overall score, highest first. Both data sources work it out with reportOverall()
// (src/lib/rubric.ts): over the report's own rubric snapshot when it has one, so it matches the report page.
// Unranked: by how far they got; stopped invites last.
function rankRows(invites: InviteRow[]) {
  const rows: Row[] = invites.map((inv) => ({
    inv,
    stage: inviteStage(inv),
    score: inv.report?.status === 'done' ? (inv.report.overall ?? null) : null,
  }));
  const byScore = (a: Row, b: Row) => b.score! - a.score! || displayName(a.inv).localeCompare(displayName(b.inv));
  const progress = (r: Row) => (r.stage.ended ? -1 : r.stage.reached);
  const byStage = (a: Row, b: Row) => progress(b) - progress(a) || (b.inv.lastActivityAt ?? '').localeCompare(a.inv.lastActivityAt ?? '');
  const ranked = rows.filter((r) => r.score !== null).sort(byScore);
  // Equal scores share a rank: 1, 1, 3.
  ranked.forEach((r, i) => {
    const prev = ranked[i - 1];
    r.rank = prev && prev.score === r.score ? prev.rank : i + 1;
  });
  return { ranked, rest: rows.filter((r) => r.score === null).sort(byStage) };
}

export function CampaignView({ id }: { id: string }) {
  const { campaign, loading, error } = useCampaign(id);
  const { invites, loading: invitesLoading } = useInvites();

  if (loading) return <CampaignSkeleton />;
  if (!campaign) {
    return (
      <EmptyState
        icon={error ? <AlertTriangle /> : <BriefcaseBusiness />}
        title={error ? "This campaign couldn't be loaded" : 'No campaign with this id'}
        className="py-24"
      >
        <p>
          {error ? 'Check your connection and try again.' : 'The link may be old, the campaign was removed, or it isn’t shared with you.'}
        </p>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link href="/dashboard/campaigns">
            <ArrowLeft aria-hidden />
            Back to campaigns
          </Link>
        </Button>
      </EmptyState>
    );
  }

  return <Loaded campaign={campaign} invites={invites.filter((i) => i.campaignId === campaign.id)} invitesLoading={invitesLoading} />;
}

function Loaded({ campaign, invites, invitesLoading }: { campaign: Campaign; invites: InviteRow[]; invitesLoading: boolean }) {
  const [busy, setBusy] = useState(false);
  const [confirmExpire, setConfirmExpire] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const router = useRouter();
  const closed = campaign.status === 'closed'; // shown as "Expired"
  const reason = closedReason(campaign); // why it takes no new candidates, if it doesn't
  const owner = campaign.access === 'owner';
  const admin = canAdminCampaign(campaign.access); // expire or reopen, invite team members
  // The link is stored relative; show it in full, with this site's public address, so it can go straight
  // onto a careers page.
  // Safe to read window here: this only renders in the browser, once the campaign has loaded.
  const fullLink = typeof window === 'undefined' ? campaign.link : `${window.location.origin}${campaign.link}`;
  const { ranked, rest } = rankRows(invites);
  // Ask AI: while a request is in use, only the candidates in its answer, in its order (src/lib/ai-filter.ts).
  const [aiFilter, setAiFilter] = useState<ActiveAiFilter | null>(null);
  const aiRows = aiFilter ? aiFilterRows([...ranked, ...rest], aiFilter.result) : null;
  const scores = ranked.map((r) => r.score!);
  const average = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;

  // Expire (the API's "closed") or reopen. Success only once the backend has answered.
  async function setStatus(next: CampaignStatus) {
    setBusy(true);
    try {
      await api.setCampaignStatus(campaign.id, next);
      toast.success(next === 'open' ? 'Campaign reopened' : 'Campaign expired', {
        description: next === 'open' ? 'New candidates can start again.' : "Candidates and reports stay. New candidates can't start.",
      });
      setConfirmExpire(false);
      invalidate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <FadeIn className="space-y-6">
      <header className="space-y-4">
        <Link href="/dashboard/campaigns" className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="size-3.5" aria-hidden />
          Campaigns
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">{campaign.name}</h1>
              <CampaignStatusBadge campaign={campaign} />
            </div>
            <p className="text-sm text-muted-foreground">
              {campaign.role} · {dimensionsLabel(campaign)} · Created {formatDate(campaign.createdAt)}
              {!owner && ` · ${sharedWithYou(campaign.access)}`}
            </p>
          </div>
          {(admin || canDeleteCampaign(campaign.access)) && (
            <div className="flex flex-wrap items-center gap-2 self-start">
              {admin && (
                <Button size="sm" variant="outline" onClick={() => (closed ? setStatus('open') : setConfirmExpire(true))} disabled={busy}>
                  {busy ? <Loader2 className="animate-spin" aria-hidden /> : closed ? <LockOpen aria-hidden /> : <Lock aria-hidden />}
                  {closed ? 'Reopen campaign' : 'Expire campaign'}
                </Button>
              )}
              {/* Only the account that created it can delete it (src/lib/account.ts). */}
              {canDeleteCampaign(campaign.access) && (
                <Button size="sm" variant="destructive" onClick={() => setDeleteOpen(true)} disabled={busy}>
                  <Trash2 aria-hidden />
                  Delete campaign
                </Button>
              )}
            </div>
          )}
        </div>
      </header>

      <DeleteCampaignDialog campaign={campaign} open={deleteOpen} onOpenChange={setDeleteOpen} onDeleted={() => router.push('/dashboard/campaigns')} />

      <Dialog open={confirmExpire} onOpenChange={(open) => !busy && setConfirmExpire(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Expire this campaign?</DialogTitle>
            <DialogDescription>New candidates can&apos;t start. Existing candidates and reports stay.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" disabled={busy}>
                Cancel
              </Button>
            </DialogClose>
            <Button onClick={() => setStatus('closed')} disabled={busy}>
              {busy && <Loader2 className="animate-spin" aria-hidden />}
              Expire campaign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Panel title="Embed link" bodyClassName="space-y-2 p-4">
        <p className="text-sm text-muted-foreground">
          Put this link on your careers page or in a job post. Candidates who open it enter their name and email and get their invite code by email.
        </p>
        <div className="flex items-center gap-2 rounded-lg border bg-muted/30 py-1.5 pr-1.5 pl-3">
          <code className="min-w-0 flex-1 truncate font-mono text-[13px]" title={fullLink}>
            {fullLink}
          </code>
          <CopyButton value={fullLink} label="Copy link">
            Copy
          </CopyButton>
        </div>
        {reason && (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Info className="mt-px size-3.5 shrink-0" aria-hidden />
            {CAMPAIGN_CLOSED_NOTE[reason]}
          </p>
        )}
      </Panel>

      <section aria-labelledby="monitor-title" className="space-y-3">
        <h2 id="monitor-title" className="text-sm font-medium">
          Monitor
        </h2>
        <StaggerList as="div" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <KpiCard icon={<Users />} label="Applied" value={campaign.counts.applied} sub="Invited or applied through the link" />
          <KpiCard icon={<Hourglass />} label="Processing" value={campaign.counts.processing} sub="Reports being written" />
          <KpiCard icon={<Send />} label="Submitted" value={campaign.counts.submitted} sub="Shared their sessions" />
          <KpiCard
            icon={<CircleCheck />}
            label="Reports ready"
            value={campaign.counts.reportsReady}
            sub={average != null ? `Average score ${average.toFixed(1)}` : 'No reports yet'}
          />
          <KpiCard icon={<AlertTriangle />} label="Flagged" value={campaign.counts.flagged} tone="red" sub="Secrets typed or files outside the project" />
        </StaggerList>
        <LimitsPanel campaign={campaign} taken={invitesLoading ? undefined : seatsTaken(invites)} canEdit={admin} />
      </section>

      <div className={cn('grid gap-6', admin && 'lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start')}>
        <Panel
          title={aiRows ? 'Candidates the AI picked, best match first' : 'Candidates, best first'}
          action={!invitesLoading && <span className="text-xs text-muted-foreground tabular-nums">{plural(invites.length, 'candidate')}</span>}
        >
          {!invitesLoading && invites.length > 0 && (
            <AskAi campaignId={campaign.id} active={aiFilter} shown={aiRows?.length ?? 0} onChange={setAiFilter} className="border-b p-4" />
          )}
          {invitesLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-12 rounded-lg" />
              ))}
            </div>
          ) : invites.length === 0 ? (
            <EmptyState icon={<BriefcaseBusiness />} title="No candidates yet">
              Candidates who start from this campaign&apos;s link appear here, ranked once their reports are ready.
            </EmptyState>
          ) : aiRows ? (
            aiRows.length > 0 ? (
              <StaggerList as="ol" key={aiFilter?.query} className="divide-y" aria-label="Candidates the AI picked, best match first">
                {aiRows.map((r) => (
                  <StaggerItem key={r.inv.id}>
                    <CandidateRow row={{ ...r, rank: undefined }} />
                  </StaggerItem>
                ))}
              </StaggerList>
            ) : (
              <EmptyState icon={<Sparkles />} title="No candidates match">
                Try asking in other words, or clear the request to see everyone.
              </EmptyState>
            )
          ) : (
            <>
              {ranked.length > 0 && (
                <StaggerList as="ol" className="divide-y">
                  {ranked.map((r) => (
                    <StaggerItem key={r.inv.id}>
                      <CandidateRow row={r} />
                    </StaggerItem>
                  ))}
                </StaggerList>
              )}
              {rest.length > 0 && (
                <>
                  <p className="border-y bg-muted/30 px-4 py-1.5 text-xs text-muted-foreground first:border-t-0">No report yet, furthest along first</p>
                  <StaggerList className="divide-y">
                    {rest.map((r) => (
                      <StaggerItem key={r.inv.id}>
                        <CandidateRow row={r} />
                      </StaggerItem>
                    ))}
                  </StaggerList>
                </>
              )}
            </>
          )}
        </Panel>

        {admin && (
          <div className="min-w-0 space-y-6">
            <SharePanel campaignId={campaign.id} />
          </div>
        )}
      </div>

      <RubricEditor campaign={campaign} />
    </FadeIn>
  );
}

// The end date and candidate limit, as words. Owners and admins can edit both in place (the same two choices as
// the New campaign form) and save with PATCH /admin/campaigns/:id; the toast says "saved" only after the backend
// answers, and the page reloads the campaign from the API. Only the fields that changed are sent, so a campaign
// that has already ended can still have its limit changed.
function LimitsPanel({ campaign, taken, canEdit }: { campaign: Campaign; taken: number | undefined; canEdit: boolean }) {
  const [draft, setDraft] = useState<LimitsDraft | null>(null); // null: not editing
  const [problem, setProblem] = useState<{ text: string; field: 'date' | 'max' } | null>(null);
  const [busy, setBusy] = useState(false);

  function startEditing() {
    setDraft(draftFrom(campaign));
    setProblem(null);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const saved = draftFrom(campaign);
    const sameEnd = draft.end === saved.end && draft.date?.getTime() === saved.date?.getTime();
    const sameCap = draft.cap === saved.cap && (draft.cap === 'none' || draft.max.trim() === saved.max);
    // Each changed field is read on its own (the other one left out), so an unchanged end date that has already
    // passed doesn't block saving a new limit.
    const update: CampaignLimitsUpdate = {};
    for (const field of ['date', 'max'] as const) {
      if (field === 'date' ? sameEnd : sameCap) continue;
      const read = readDraft(field === 'date' ? { ...draft, cap: 'none' } : { ...draft, end: 'none' });
      if ('problem' in read) {
        setProblem({ text: read.problem, field: read.field });
        document.getElementById(`campaign-limits-${read.field}`)?.focus();
        return;
      }
      if (field === 'date') update.expiresAt = read.limits.expiresAt;
      else update.maxCandidates = read.limits.maxCandidates;
    }
    if (Object.keys(update).length === 0) {
      setDraft(null);
      return;
    }
    setBusy(true);
    try {
      const next = await api.updateCampaignLimits(campaign.id, update);
      const reason = closedReason(next);
      toast.success('End date and limit saved', {
        description: reason === 'full' ? 'The campaign is full: new candidates can’t start until the limit is raised.' : `${endDateLabel(next)} · ${limitLabel(next, undefined)}.`,
      });
      setDraft(null);
      invalidate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The changes weren’t saved. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="End date and candidate limit"
      action={
        canEdit &&
        !draft && (
          <Button type="button" variant="ghost" size="xs" onClick={startEditing}>
            <Pencil aria-hidden />
            Edit
          </Button>
        )
      }
      bodyClassName="p-4"
    >
      {draft ? (
        <form onSubmit={save} className="space-y-4" noValidate>
          <LimitsFields
            idPrefix="campaign-limits"
            value={draft}
            onChange={(next) => {
              setDraft(next);
              setProblem(null);
            }}
            invalid={problem?.field}
            disabled={busy}
          />
          {problem && (
            <p role="alert" className="text-sm text-danger">
              {problem.text}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" disabled={busy}>
              {busy && <Loader2 className="animate-spin" aria-hidden />}
              Save
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <p className="text-xs text-muted-foreground">Invites already sent keep the expiry date their email gave.</p>
          </div>
        </form>
      ) : (
        <dl className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-start gap-3">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">End date</dt>
              <dd className="text-sm font-medium">{endDateLabel(campaign)}</dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <UserRound className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">Candidate limit</dt>
              <dd className="text-sm font-medium tabular-nums">
                {limitLabel(campaign, taken)}
                {!campaign.maxCandidates && taken !== undefined && <span className="font-normal text-muted-foreground"> · {plural(taken, 'candidate')} so far</span>}
              </dd>
            </div>
          </div>
        </dl>
      )}
    </Panel>
  );
}

// Owners and admins only: email a teammate a link that adds this campaign to their account with the chosen
// role (POST /admin/campaigns/:id/share { email, role }). The toast says "sent" only after the backend answers.
function SharePanel({ campaignId }: { campaignId: string }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<ShareRole>('viewer');
  const [busy, setBusy] = useState(false);

  async function share(e: React.FormEvent) {
    e.preventDefault();
    const address = email.trim();
    if (!address) return;
    setBusy(true);
    try {
      await api.shareCampaign(campaignId, address, role);
      const label = SHARE_ROLES.find((r) => r.value === role)?.label ?? role;
      toast.success(`Sent an invite to ${address}`, { description: `They join as ${label}. The link in the email works for 7 days.` });
      setEmail('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The invite couldn't be sent. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="Invite team members" bodyClassName="p-4">
      <form onSubmit={share} className="space-y-3" noValidate>
        <p id="share-help" className="text-xs text-pretty text-muted-foreground">
          Give a teammate access to this campaign. Viewers can read candidates and reports; editors can also invite candidates and make decisions; admins can
          also expire the campaign and invite others.
        </p>
        <div className="space-y-1.5">
          <Label htmlFor="share-email">Email</Label>
          <Input
            id="share-email"
            type="email"
            autoComplete="off"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-describedby="share-help"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="share-role">Role</Label>
          {/* The select and the button share one row, so they line up. */}
          <div className="flex items-center gap-2">
            <Select value={role} onValueChange={(v) => setRole(v as ShareRole)}>
              <SelectTrigger id="share-role" className="min-w-0 flex-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SHARE_ROLES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="submit" className="shrink-0" disabled={busy || !email.trim()}>
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
              Send invite
            </Button>
          </div>
        </div>
      </form>
    </Panel>
  );
}

// One candidate: rank, name, then the computed checks once there's a report (the stage before that).
function CandidateRow({ row }: { row: Row }) {
  const { inv, stage, score, rank } = row;
  const done = inv.report?.status === 'done';
  return (
    <Link
      href={`/dashboard/candidates/${inv.id}`}
      className="flex items-center gap-3 px-4 py-3 transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
    >
      <span className="w-5 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
        {rank && <span className="sr-only">Rank </span>}
        {rank}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{displayName(inv)}</p>
          <p className="truncate text-xs text-muted-foreground">{inv.candidateEmail}</p>
          {row.reason && (
            <p className="mt-1 flex items-start gap-1 text-xs text-foreground/80">
              <Sparkles className="mt-px size-3 shrink-0 text-muted-foreground" aria-hidden />
              <span className="sr-only">Why: </span>
              {row.reason}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
          {inv.decision && <DecisionBadge decision={inv.decision} decidedAt={inv.decidedAt} />}
          {done ? (
            <>
              <HygieneBadge value={inv.report?.secretHygiene} />
              <IsolationBadge value={inv.report?.isolation} />
            </>
          ) : (
            <StageBadge stage={stage} />
          )}
        </div>
      </div>
      <Score value={score} className="w-16 shrink-0 justify-end text-right" />
    </Link>
  );
}

export function CampaignSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading campaign">
      <div className="space-y-3">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-7 w-64 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Skeleton className="h-32 rounded-xl" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    </div>
  );
}
