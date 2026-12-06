// Small pieces shared by the campaign pages: the status badge, the end date and limit as words, the counts and
// the chosen rubric. Status is always written out; colour only backs it up.
import { Lock } from 'lucide-react';
import { cn } from 'cn';
import { StatusBadge } from '@/components/dashboard/status';
import { CATEGORIES, chosenDimensions, customKeys, DIMENSIONS, type CategoryId } from '@/lib/rubric';
import { plural } from '@/lib/stage';
import { ACCESS_LABEL } from '@/lib/account';
import { closedReason } from '@/lib/campaign';
import type { Campaign } from '@/lib/types';
import { formatDate } from '@/lib/wording';

// Whether it takes new candidates, and if not why (src/lib/campaign.ts): Open, Expired (the API's "closed",
// eval-backend docs/ACCOUNTS.md "Round 2"), Ended (past its end date) or Full (its candidate limit is reached).
const BADGES = {
  open: { tone: 'green', label: 'Open', title: 'Taking new candidates' },
  closed: { tone: 'neutral', label: 'Expired', title: 'Closed by its owner or an admin' },
  expired: { tone: 'neutral', label: 'Ended', title: 'Its end date has passed' },
  full: { tone: 'amber', label: 'Full', title: 'Its candidate limit is reached' },
} as const;

export function CampaignStatusBadge({ campaign }: { campaign: Pick<Campaign, 'status' | 'expired' | 'full'> }) {
  const badge = BADGES[closedReason(campaign) ?? 'open'];
  return (
    <StatusBadge tone={badge.tone} title={badge.title}>
      {badge.label}
    </StatusBadge>
  );
}

// "Ends 31 Dec 2026", "Ended 3 Dec 2026" or "No end date".
export function endDateLabel(c: Pick<Campaign, 'expiresAt' | 'expired'>): string {
  if (!c.expiresAt) return 'No end date';
  return `${c.expired ? 'Ended' : 'Ends'} ${formatDate(c.expiresAt)}`;
}

// "12 of 50 candidates" or "No limit" (taken: the campaign's invites except revoked ones; undefined while they load).
export function limitLabel(c: Pick<Campaign, 'maxCandidates'>, taken: number | undefined): string {
  if (!c.maxCandidates) return 'No limit';
  const max = c.maxCandidates.toLocaleString('en-GB');
  return taken === undefined ? `Up to ${max} candidates` : `${taken.toLocaleString('en-GB')} of ${max} candidates`;
}

// "5 of 10 dimensions"; just "12 dimensions" once the campaign has its own (custom) ones besides the built-in rubric.
export const dimensionsLabel = (c: Pick<Campaign, 'dimensions'>) =>
  customKeys(c.dimensions).length > 0 ? plural(c.dimensions.length, 'dimension') : `${c.dimensions.length} of ${DIMENSIONS.length} dimensions`;

// Said next to a campaign someone else owns and shared with this account: "Shared with you as Editor".
export const sharedWithYou = (access: Campaign['access']) => `Shared with you as ${ACCESS_LABEL[access]}`;

// Applied, submitted, reports ready and flagged: four across when there's room, two by two when narrow
// (a container query, so it fits both the list cards and the campaign page).
export function CampaignCounts({ counts, className }: { counts: Campaign['counts']; className?: string }) {
  const items = [
    { label: 'Applied', value: counts.applied },
    { label: 'Submitted', value: counts.submitted },
    { label: 'Reports ready', value: counts.reportsReady },
    { label: 'Flagged', value: counts.flagged, warn: counts.flagged > 0 },
  ];
  return (
    <div className={cn('@container', className)}>
      <dl className="grid grid-cols-2 gap-x-2 gap-y-3 @sm:grid-cols-4">
        {items.map((item) => (
          <div key={item.label} className="min-w-0">
            <dt className="truncate text-xs text-muted-foreground" title={item.label}>
              {item.label}
            </dt>
            <dd className={cn('text-lg font-semibold tracking-tight tabular-nums', item.warn && 'text-danger')}>{item.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// The campaign's dimensions, grouped by category, with their weights.
export function CampaignRubric({ campaign }: { campaign: Pick<Campaign, 'dimensions' | 'lockedAt'> }) {
  const chosen = chosenDimensions(campaign.dimensions);
  // The campaign's own dimensions: the campaign object has only their keys, so they're counted, not named.
  const custom = customKeys(campaign.dimensions).length;
  return (
    <div className="space-y-4">
      {(Object.keys(CATEGORIES) as CategoryId[]).map((cat) => {
        const dims = chosen.filter((d) => d.category === cat);
        if (dims.length === 0) return null;
        return (
          <div key={cat}>
            <h3 className="mb-1 text-xs font-medium text-muted-foreground">{CATEGORIES[cat].name}</h3>
            <ul className="space-y-1">
              {dims.map((d) => (
                <li key={d.id} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0">{d.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">Weight {d.weight}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {custom > 0 && (
        <p className="text-sm text-muted-foreground">
          Plus {plural(custom, 'dimension')} of this campaign&apos;s own. Reports show their names and scores.
        </p>
      )}
      <p className="flex items-start gap-1.5 border-t pt-3 text-xs text-muted-foreground">
        <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
        {campaign.lockedAt
          ? `Locked since ${formatDate(campaign.lockedAt)}. The rubric can't change after the first submission.`
          : 'The rubric locks when the first candidate submits.'}
      </p>
    </div>
  );
}
