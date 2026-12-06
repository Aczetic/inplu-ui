'use client';

// One campaign: its careers-page link, open/close, its candidates ranked by overall score, and the
// rubric it is scored on. Candidates with a report come first, best first; the rest follow by stage.
// Owners can also share it with colleagues and close or reopen it; viewers (it was shared with them) only look.
import { AlertTriangle, ArrowLeft, BriefcaseBusiness, Info, Loader2, Lock, LockOpen, Send } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { CopyButton } from '@/components/dashboard/copy-button';
import { FadeIn, StaggerItem, StaggerList } from '@/components/dashboard/motion';
import { EmptyState, Panel } from '@/components/dashboard/page-header';
import { DecisionBadge, displayName, HygieneBadge, IsolationBadge, Score, StageBadge } from '@/components/dashboard/status';
import { invalidate, useCampaign, useInvites } from '@/components/dashboard/use-data';
import { api } from '@/lib/api';
import { inviteStage, plural, type Stage } from '@/lib/stage';
import type { Campaign, InviteRow } from '@/lib/types';
import { formatDate } from '@/lib/wording';
import { CampaignCounts, CampaignRubric, CampaignStatusBadge, dimensionsLabel, SHARED_WITH_YOU } from './campaign-parts';

type Row = { inv: InviteRow; stage: Stage; score: number | null; rank?: number };

// Ranked: a finished report's overall score, highest first (the mock and the backend both use
// overallScore() from the rubric). Unranked: by how far they got; stopped invites last.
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
  const closed = campaign.status === 'closed';
  const owner = campaign.access === 'owner';
  // The link is stored relative; show it in full, with this site's public address, so it can go straight
  // onto a careers page.
  // Safe to read window here: this only renders in the browser, once the campaign has loaded.
  const fullLink = typeof window === 'undefined' ? campaign.link : `${window.location.origin}${campaign.link}`;
  const { ranked, rest } = rankRows(invites);

  async function toggle() {
    setBusy(true);
    try {
      await api.setCampaignStatus(campaign.id, closed ? 'open' : 'closed');
      toast.success(closed ? 'Campaign reopened' : 'Campaign closed', {
        description: closed ? 'New candidates can start again.' : "Candidates and reports stay. New candidates can't start.",
      });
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
              <CampaignStatusBadge status={campaign.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              {campaign.role} · {dimensionsLabel(campaign)} · Created {formatDate(campaign.createdAt)}
              {!owner && ` · ${SHARED_WITH_YOU}`}
            </p>
          </div>
          {owner && (
            <Button size="sm" variant="outline" className="self-start" onClick={toggle} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : closed ? <LockOpen aria-hidden /> : <Lock aria-hidden />}
              {closed ? 'Reopen campaign' : 'Close campaign'}
            </Button>
          )}
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel title="Careers-page link" bodyClassName="space-y-2 p-4">
          <p className="text-sm text-muted-foreground">
            Share this link on your careers page. Candidates who open it enter their email and get their invite code by email.
          </p>
          <div className="flex items-center gap-2 rounded-lg border bg-muted/30 py-1.5 pr-1.5 pl-3">
            <code className="min-w-0 flex-1 truncate font-mono text-[13px]" title={fullLink}>
              {fullLink}
            </code>
            <CopyButton value={fullLink} label="Copy link">
              Copy
            </CopyButton>
          </div>
          {closed && (
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-px size-3.5 shrink-0" aria-hidden />
              Closed campaigns keep their candidates and reports. New candidates can&apos;t start.
            </p>
          )}
        </Panel>
        <Panel title="So far" bodyClassName="p-4">
          <CampaignCounts counts={campaign.counts} />
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <Panel
          title="Candidates, best first"
          action={!invitesLoading && <span className="text-xs text-muted-foreground tabular-nums">{plural(invites.length, 'candidate')}</span>}
        >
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

        <div className="min-w-0 space-y-6">
          {owner && <SharePanel campaignId={campaign.id} />}
          <Panel
            title="Rubric"
            action={
              <Link href="/dashboard/rubric" className="text-xs text-muted-foreground hover:text-foreground">
                What each one means
              </Link>
            }
            bodyClassName="p-4"
          >
            <CampaignRubric campaign={campaign} />
          </Panel>
        </div>
      </div>
    </FadeIn>
  );
}

// Owners only: email a colleague a link that adds this campaign to their account as a viewer.
function SharePanel({ campaignId }: { campaignId: string }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  async function share(e: React.FormEvent) {
    e.preventDefault();
    const address = email.trim();
    if (!address) return;
    setBusy(true);
    try {
      await api.shareCampaign(campaignId, address);
      toast.success(`Sent an invite to ${address}`, { description: 'The link in it works for 7 days.' });
      setEmail('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The invite couldn't be sent. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="Share with your team" bodyClassName="p-4">
      <form onSubmit={share} className="space-y-2" noValidate>
        <Label htmlFor="share-email" className="sr-only">
          Colleague&apos;s email
        </Label>
        <div className="flex gap-2">
          <Input
            id="share-email"
            type="email"
            autoComplete="off"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-w-0 flex-1"
            aria-describedby="share-help"
          />
          <Button type="submit" size="sm" className="h-8 shrink-0" disabled={busy || !email.trim()}>
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
            Share
          </Button>
        </div>
        <p id="share-help" className="text-xs text-muted-foreground">
          They get an email with a link. Once they sign in with that address, they can see the candidates and reports.
        </p>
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
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    </div>
  );
}
