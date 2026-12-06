'use client';

// "Add from library" on the campaign page's rubric panel (eval-backend docs/ACCOUNTS.md "Rubric library per account"):
// the account's library (GET /admin/rubric, loaded when the dialog opens) minus the dimensions the campaign already
// has, each with a weight prefilled with its default (built-ins: the rubric's, the account's own: 1). Add sends
// POST /admin/campaigns/:id/dimensions { key, weight }; the row then leaves the list and the dialog stays open for
// more. At most 20 dimensions per campaign (MAX_CAMPAIGN_DIMENSIONS); the backend's 409 message is shown if it refuses.
import { AlertTriangle, Loader2, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useLibrary } from '@/components/dashboard/use-data';
import { api } from '@/lib/api';
import { MAX_CAMPAIGN_DIMENSIONS } from '@/lib/dimensions';
import type { CampaignDimension, LibraryDimension } from '@/lib/types';
import { WeightSelect } from './weight-select';

export function AddFromLibraryDialog({
  open,
  onOpenChange,
  campaignId,
  have,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaignId: string;
  have: CampaignDimension[];
  onAdded: (saved: CampaignDimension) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] grid-rows-[auto_minmax(0,1fr)] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add from your library</DialogTitle>
          <DialogDescription>
            The campaign gets its own copy, so later edits on the Rubric page don&apos;t change it.{' '}
            <Link href="/dashboard/rubric" className="text-foreground underline underline-offset-2">
              Write or edit dimensions on the Rubric page
            </Link>
            .
          </DialogDescription>
        </DialogHeader>
        {/* Mounted only while open (Radix unmounts closed content), so the library loads when the dialog opens. */}
        <LibraryList campaignId={campaignId} have={have} onAdded={onAdded} />
      </DialogContent>
    </Dialog>
  );
}

function LibraryList({ campaignId, have, onAdded }: { campaignId: string; have: CampaignDimension[]; onAdded: (saved: CampaignDimension) => void }) {
  const { library, loading, error, reload } = useLibrary();
  const haveKeys = new Set(have.map((d) => d.key));
  const available = library.filter((d) => !haveKeys.has(d.key));
  const atMax = have.length >= MAX_CAMPAIGN_DIMENSIONS;

  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-16 rounded-lg" />
        ))}
      </div>
    );
  }
  if (error && library.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <AlertTriangle className="size-4" aria-hidden />
        Your library couldn&apos;t be loaded.
        <Button size="xs" variant="outline" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (available.length === 0) {
    return <p className="text-sm text-muted-foreground">Every dimension in your library is already in this campaign. Add new ones on the Rubric page.</p>;
  }
  return (
    <div className="-mx-4 min-h-0 overflow-y-auto border-t px-4">
      {atMax && (
        <p role="status" className="pt-3 text-xs text-muted-foreground">
          This campaign has {MAX_CAMPAIGN_DIMENSIONS} dimensions, the most it can have. Remove one to add another.
        </p>
      )}
      <ul className="divide-y">
        {available.map((d) => (
          <LibraryRow key={d.key} campaignId={campaignId} dimension={d} disabled={atMax} onAdded={onAdded} />
        ))}
      </ul>
    </div>
  );
}

function LibraryRow({ campaignId, dimension: d, disabled, onAdded }: { campaignId: string; dimension: LibraryDimension; disabled: boolean; onAdded: (saved: CampaignDimension) => void }) {
  const [weight, setWeight] = useState(d.defaultWeight);
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    try {
      const saved = await api.addDimension(campaignId, { key: d.key, weight });
      toast.success('Dimension added', { description: `New reports in this campaign score “${saved.name}” at weight ${saved.weight}.` });
      onAdded(saved);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The dimension wasn’t added. Try again.');
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:gap-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium break-words">{d.name}</span>
          <span className="rounded-md border px-1.5 py-0.5 text-[11px] leading-none text-muted-foreground">{d.builtin ? 'Built-in' : 'Yours'}</span>
        </div>
        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed break-words text-muted-foreground">{d.measures}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="text-xs text-muted-foreground" aria-hidden>
          Weight
        </span>
        <WeightSelect value={weight} onChange={setWeight} label={`Weight for ${d.name}`} disabled={busy || disabled} />
        <Button size="sm" variant="outline" onClick={add} disabled={busy || disabled} aria-label={`Add ${d.name}`}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />}
          Add
        </Button>
      </div>
    </li>
  );
}
