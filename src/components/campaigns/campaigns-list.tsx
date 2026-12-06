'use client';

// All campaigns as cards: those taking new candidates first (not expired, ended or full), newest first within
// each group.
import { AlertTriangle, BriefcaseBusiness, Plus } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { FadeIn, HoverLift, StaggerItem, StaggerList } from '@/components/dashboard/motion';
import { EmptyState, PageHeader, Panel } from '@/components/dashboard/page-header';
import { useCampaigns } from '@/components/dashboard/use-data';
import { closedReason } from '@/lib/campaign';
import { plural } from '@/lib/stage';
import type { Campaign } from '@/lib/types';
import { formatDate } from '@/lib/wording';
import { CampaignCounts, CampaignStatusBadge, dimensionsLabel, endDateLabel, sharedWithYou } from './campaign-parts';

export function CampaignsList() {
  const { campaigns, loading, error } = useCampaigns();
  // The list arrives newest first; a stable sort keeps that order inside each group.
  const takes = (c: Campaign) => Number(closedReason(c) === null);
  const sorted = [...campaigns].sort((a, b) => takes(b) - takes(a));
  const open = campaigns.filter(takes).length;

  return (
    <FadeIn className="space-y-6">
      <PageHeader
        title="Campaigns"
        description="Each campaign is one opening, with its own link and rubric."
        actions={
          <Button asChild size="sm">
            <Link href="/dashboard/campaigns/new">
              <Plus />
              New campaign
            </Link>
          </Button>
        }
      />

      {!loading && !error && campaigns.length > 0 && (
        <p className="text-xs text-muted-foreground tabular-nums">
          {plural(campaigns.length, 'campaign')}, {open} open
        </p>
      )}

      {loading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <Panel>
          <EmptyState icon={<AlertTriangle />} title="Campaigns couldn't be loaded">
            Check your connection and try again.
          </EmptyState>
        </Panel>
      ) : campaigns.length === 0 ? (
        <Panel>
          <EmptyState icon={<BriefcaseBusiness />} title="No campaigns yet">
            <p>Create one for each opening. It gets a link for your careers page and the rubric you choose.</p>
            <Button asChild size="sm" className="mt-4">
              <Link href="/dashboard/campaigns/new">New campaign</Link>
            </Button>
          </EmptyState>
        </Panel>
      ) : (
        <StaggerList as="div" className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {sorted.map((c) => (
            <StaggerItem as="div" key={c.id} className="min-w-0">
              <HoverLift className="h-full">
                <Link
                  href={`/dashboard/campaigns/${c.id}`}
                  className="flex h-full flex-col gap-4 rounded-xl border bg-card p-4 transition-shadow outline-none hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate font-medium">{c.name}</h2>
                      <p className="truncate text-sm text-muted-foreground">
                        {c.role} · {dimensionsLabel(c)}
                      </p>
                    </div>
                    <CampaignStatusBadge campaign={c} />
                  </div>
                  <CampaignCounts counts={c.counts} />
                  <p className="mt-auto text-xs text-muted-foreground">
                    Created {formatDate(c.createdAt)} · {endDateLabel(c)}
                    {c.maxCandidates ? ` · Up to ${c.maxCandidates.toLocaleString('en-GB')} candidates` : ''}
                    {c.access !== 'owner' && ` · ${sharedWithYou(c.access)}`}
                  </p>
                </Link>
              </HoverLift>
            </StaggerItem>
          ))}
        </StaggerList>
      )}
    </FadeIn>
  );
}
