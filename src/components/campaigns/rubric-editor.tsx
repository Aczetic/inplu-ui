'use client';

// The campaign page's rubric (eval-backend docs/ACCOUNTS.md "Round 2, phase 3" and "Rubric library per account"): the
// campaign's own dimensions in order (GET /admin/campaigns/:id/dimensions), each with what it measures, its 1/3/5
// descriptions and its weight. Owners and admins change it (src/lib/account.ts canAdminCampaign); editors and viewers
// read it:
// - weight: 0.5–3, saved as soon as it is chosen (PATCH { weight }; the toast comes after the backend answers);
// - Remove: after a confirmation; never below 3 dimensions (the backend's 409 message is shown if it refuses);
// - Add from library: the account's library dimensions the campaign doesn't have yet (POST { key, weight });
//   at most 20. The text of dimensions is written and edited on the Rubric page only; the campaign keeps a copy.
// Rules: src/lib/dimensions.ts. Every report keeps the rubric it was scored with, so changing it is allowed at
// any time; only reports written afterwards use the change.
import { AlertTriangle, Info, Loader2, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { AnchorsToggle } from '@/components/dashboard/anchor-cards';
import { Panel } from '@/components/dashboard/page-header';
import { invalidate, useDimensions } from '@/components/dashboard/use-data';
import { canAdminCampaign } from '@/lib/account';
import { api } from '@/lib/api';
import { MAX_CAMPAIGN_DIMENSIONS, MIN_CAMPAIGN_DIMENSIONS, weightShare } from '@/lib/dimensions';
import { plural } from '@/lib/stage';
import type { Campaign, CampaignDimension } from '@/lib/types';
import { AddFromLibraryDialog } from './add-from-library';
import { WeightSelect } from './weight-select';

export function RubricEditor({ campaign }: { campaign: Pick<Campaign, 'id' | 'access'> }) {
  const { dimensions, setDimensions, loading, error, reload } = useDimensions(campaign.id);
  const canChange = canAdminCampaign(campaign.access);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<CampaignDimension | null>(null);

  const total = dimensions.reduce((sum, d) => sum + d.weight, 0);
  const atMin = dimensions.length <= MIN_CAMPAIGN_DIMENSIONS;
  const atMax = dimensions.length >= MAX_CAMPAIGN_DIMENSIONS;

  // After the backend answered a change: show its answer at once, then reload everything on the page (the
  // campaign's dimension count and the candidates' scores follow the rubric).
  function replace(saved: CampaignDimension) {
    setDimensions((prev) => {
      const at = prev.findIndex((d) => d.id === saved.id);
      return at < 0 ? [...prev, saved] : prev.map((d) => (d.id === saved.id ? saved : d));
    });
    invalidate();
  }

  return (
    <Panel
      title="Rubric"
      action={
        <span className="flex items-center gap-3 text-xs text-muted-foreground">
          {!loading && !error && <span className="tabular-nums">{plural(dimensions.length, 'dimension')}</span>}
          <Link href="/dashboard/rubric" className="hover:text-foreground">
            Rubric library
          </Link>
        </span>
      }
    >
      <div className="space-y-2 px-4 pt-4 pb-3">
        <p className="max-w-3xl text-sm text-foreground/85">
          Each report scores these from 1 to 5. The overall score is their weighted average: a dimension with weight 2 counts twice as much as one with weight 1.
        </p>
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Info className="mt-px size-3.5 shrink-0" aria-hidden />
          Reports already written keep the rubric they were scored with.
          {canChange ? ' Dimensions are written and edited on the Rubric page; this campaign keeps its own copy.' : ' Only the campaign’s owner or an admin can change it.'}
        </p>
      </div>

      {loading ? (
        <div className="space-y-2 border-t p-4">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-16 rounded-lg" />
          ))}
        </div>
      ) : error && dimensions.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3 border-t p-4 text-sm text-muted-foreground">
          <AlertTriangle className="size-4" aria-hidden />
          The rubric couldn&apos;t be loaded.
          <Button size="xs" variant="outline" onClick={reload}>
            Try again
          </Button>
        </div>
      ) : (
        <ol className="divide-y border-t">
          {dimensions.map((d) => (
            <DimensionRow
              key={d.id}
              campaignId={campaign.id}
              dimension={d}
              total={total}
              canChange={canChange}
              atMin={atMin}
              onSaved={replace}
              onRemove={() => setRemoving(d)}
            />
          ))}
        </ol>
      )}

      {canChange && !loading && !(error && dimensions.length === 0) && (
        <div className="space-y-2 border-t p-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="outline" onClick={() => setAdding(true)} disabled={atMax}>
              <Plus aria-hidden />
              Add from library
            </Button>
            <p className="text-xs text-muted-foreground">
              {atMax
                ? `A campaign can have at most ${MAX_CAMPAIGN_DIMENSIONS} dimensions. Remove one to add another.`
                : atMin
                  ? `A campaign needs at least ${MIN_CAMPAIGN_DIMENSIONS} dimensions, so none can be removed until you add one.`
                  : `Add a built-in dimension or one of your own. Up to ${MAX_CAMPAIGN_DIMENSIONS} dimensions.`}
            </p>
          </div>
        </div>
      )}

      {canChange && (
        <AddFromLibraryDialog
          open={adding}
          onOpenChange={setAdding}
          campaignId={campaign.id}
          have={dimensions}
          onAdded={replace}
        />
      )}

      <RemoveDialog
        campaignId={campaign.id}
        dimension={removing}
        onClose={() => setRemoving(null)}
        onRemoved={(id) => {
          setDimensions((prev) => prev.filter((d) => d.id !== id));
          setRemoving(null);
          invalidate();
        }}
      />
    </Panel>
  );
}

// One dimension: name, kind, what it measures, weight (a choice for owners and admins), and its 1/3/5 on demand.
function DimensionRow({
  campaignId,
  dimension: d,
  total,
  canChange,
  atMin,
  onSaved,
  onRemove,
}: {
  campaignId: string;
  dimension: CampaignDimension;
  total: number;
  canChange: boolean;
  atMin: boolean;
  onSaved: (saved: CampaignDimension) => void;
  onRemove: () => void;
}) {
  const [pendingWeight, setPendingWeight] = useState<number | null>(null); // chosen, waiting for the backend

  async function saveWeight(weight: number) {
    if (weight === d.weight) return;
    setPendingWeight(weight);
    try {
      const saved = await api.updateDimension(campaignId, d.id, { weight });
      onSaved(saved);
      toast.success('Weight saved', { description: `“${saved.name}” now has weight ${saved.weight}. New reports use it.` });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The weight wasn’t saved. Try again.');
    } finally {
      setPendingWeight(null);
    }
  }

  const shown = pendingWeight ?? d.weight;

  return (
    <li className="space-y-2 px-4 py-3.5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-medium break-words">{d.name}</h3>
            <span className="rounded-md border px-1.5 py-0.5 text-[11px] leading-none text-muted-foreground">{d.builtin ? 'Built-in' : 'Custom'}</span>
          </div>
          <p className="mt-0.5 text-sm break-words whitespace-pre-line text-muted-foreground">{d.measures}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {canChange ? (
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground" aria-hidden>
                Weight
              </span>
              <WeightSelect value={shown} onChange={saveWeight} label={`Weight of ${d.name}`} disabled={pendingWeight !== null} />
              {pendingWeight !== null && <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-label="Saving the weight" />}
            </div>
          ) : (
            <span className="rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground tabular-nums">Weight {d.weight}</span>
          )}
          <span className="w-9 text-right text-xs text-muted-foreground tabular-nums" title="Share of the overall score">
            {weightShare(shown, total - d.weight + shown)}%<span className="sr-only"> of the overall score</span>
          </span>
          {canChange && (
            <Button
                size="xs"
                variant="ghost"
                onClick={onRemove}
                disabled={atMin}
                title={atMin ? `A campaign needs at least ${MIN_CAMPAIGN_DIMENSIONS} dimensions` : undefined}
              aria-label={`Remove ${d.name}`}
            >
              <Trash2 aria-hidden />
              Remove
            </Button>
          )}
        </div>
      </div>
      <AnchorsToggle anchors={d.anchors} />
    </li>
  );
}

// Confirm before removing. A refusal (the backend's 409 at 3 dimensions, a 403) is shown in the dialog.
function RemoveDialog({
  campaignId,
  dimension,
  onClose,
  onRemoved,
}: {
  campaignId: string;
  dimension: CampaignDimension | null;
  onClose: () => void;
  onRemoved: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function remove() {
    if (!dimension) return;
    setBusy(true);
    setProblem(null);
    try {
      await api.deleteDimension(campaignId, dimension.id);
      toast.success('Dimension removed', { description: `New reports in this campaign won't score “${dimension.name}”.` });
      onRemoved(dimension.id);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'It wasn’t removed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={dimension !== null}
      onOpenChange={(open) => {
        if (!open && !busy) {
          setProblem(null);
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove “{dimension?.name}”?</DialogTitle>
          <DialogDescription>
            New reports in this campaign won&apos;t score it. Reports already written keep the rubric they were scored with.
            {dimension &&
              (dimension.builtin
                ? ' You can add it back from your library later.'
                : ' Adding it back later copies the text in your library then, if it’s still there.')}
          </DialogDescription>
        </DialogHeader>
        {problem && (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={busy}>
              Cancel
            </Button>
          </DialogClose>
          <Button variant="destructive" onClick={remove} disabled={busy}>
            {busy && <Loader2 className="animate-spin" aria-hidden />}
            Remove
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
