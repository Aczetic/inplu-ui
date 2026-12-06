// Small pieces shared by the campaign pages: the Open/Expired badge, the counts and the chosen rubric.
// Status is always written out; colour only backs it up.
import { Lock } from 'lucide-react';
import { cn } from 'cn';
import { StatusBadge } from '@/components/dashboard/status';
import { CATEGORIES, chosenDimensions, DIMENSIONS, type CategoryId } from '@/lib/rubric';
import { ACCESS_LABEL } from '@/lib/account';
import type { Campaign } from '@/lib/types';
import { formatDate } from '@/lib/wording';

// The API says open | closed; people see a closed campaign as "Expired" (eval-backend docs/ACCOUNTS.md "Round 2").
export function CampaignStatusBadge({ status }: { status: Campaign['status'] }) {
  return status === 'open' ? <StatusBadge tone="green">Open</StatusBadge> : <StatusBadge tone="neutral">Expired</StatusBadge>;
}

// "5 of 10 dimensions"
export const dimensionsLabel = (c: Pick<Campaign, 'dimensions'>) => `${c.dimensions.length} of ${DIMENSIONS.length} dimensions`;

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
      <p className="flex items-start gap-1.5 border-t pt-3 text-xs text-muted-foreground">
        <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
        {campaign.lockedAt
          ? `Locked since ${formatDate(campaign.lockedAt)}. The rubric can't change after the first submission.`
          : 'The rubric locks when the first candidate submits.'}
      </p>
    </div>
  );
}
