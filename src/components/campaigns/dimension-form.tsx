'use client';

// Add a custom dimension to a campaign's rubric, or edit one (eval-backend docs/ACCOUNTS.md "Round 2, phase 3"):
// a title, how to measure it, optional descriptions of 1, 3 and 5, and (when adding) a weight. Rules:
// src/lib/dimensions.ts, checked before anything is sent.
//
// "Enhance with AI" sends the current title and description to POST /admin/rubric/enhance and shows the answer
// next to the form. "Use suggestion" copies it into the fields (still editable); "Keep mine" puts it away. Nothing
// is saved until Save, which sends POST (add) or PATCH with only the fields that changed (edit). Toasts say "saved"
// only after the backend answers.
import { Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { AnchorCards } from '@/components/dashboard/anchor-cards';
import { api } from '@/lib/api';
import {
  DIMENSION_NAME_MAX,
  EMPTY_ANCHORS,
  EMPTY_DRAFT,
  LEVEL_LABEL,
  LEVELS,
  MEASURES_MAX,
  MEASURES_MIN,
  WEIGHTS,
  checkEnhanceDraft,
  readDraft,
  type DimensionDraft,
  type DimensionField,
  type DimensionProblem,
} from '@/lib/dimensions';
import { LIVE_DATA } from '@/lib/live/mode';
import type { CampaignDimension, DimensionUpdate, EnhancedDimension } from '@/lib/types';

const draftFrom = (d: CampaignDimension): DimensionDraft => ({ name: d.name, measures: d.measures, anchors: d.anchors ?? EMPTY_ANCHORS, weight: d.weight });

export function DimensionForm({
  campaignId,
  editing,
  onSaved,
  onCancel,
}: {
  campaignId: string;
  editing?: CampaignDimension; // a custom dimension to edit; adding a new one without it
  onSaved: (saved: CampaignDimension) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<DimensionDraft>(() => (editing ? draftFrom(editing) : EMPTY_DRAFT));
  const [problem, setProblem] = useState<DimensionProblem | null>(null);
  const [saving, setSaving] = useState(false);
  // The AI helper: the draft it was asked about, its answer, and a refusal (429, 502, 503) in plain words.
  const [asking, setAsking] = useState(false);
  const [suggestion, setSuggestion] = useState<{ asked: { name: string; measures: string }; answer: EnhancedDimension } | null>(null);
  const [enhanceError, setEnhanceError] = useState<string | null>(null);
  const [used, setUsed] = useState(false); // the suggestion was just copied into the form

  const idPrefix = editing ? `dimension-${editing.id}` : 'new-dimension';
  const invalid = (field: DimensionField) => problem?.field === field;

  function change(next: Partial<DimensionDraft>) {
    setDraft((prev) => ({ ...prev, ...next }));
    setProblem(null);
    setUsed(false);
  }

  async function enhance() {
    const asked = { name: draft.name.trim(), measures: draft.measures.trim() };
    const tooLittle = checkEnhanceDraft(asked);
    if (tooLittle) {
      setEnhanceError(tooLittle);
      return;
    }
    setAsking(true);
    setEnhanceError(null);
    try {
      const answer = await api.enhanceDimension(asked);
      setSuggestion({ asked, answer });
      setUsed(false);
    } catch (err) {
      setEnhanceError(err instanceof Error ? err.message : 'The AI couldn’t answer this time. Try again in a moment.');
    } finally {
      setAsking(false);
    }
  }

  function applySuggestion() {
    if (!suggestion) return;
    const { name, measures, anchors } = suggestion.answer;
    setDraft((prev) => ({ ...prev, name, measures, anchors: { ...anchors } }));
    setSuggestion(null);
    setProblem(null);
    setUsed(true);
    document.getElementById(`${idPrefix}-name`)?.focus();
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const read = readDraft(draft);
    if ('problem' in read) {
      setProblem(read.problem);
      const field = read.problem.field === 'anchors' ? 'anchor-1' : read.problem.field;
      document.getElementById(`${idPrefix}-${field}`)?.focus();
      return;
    }
    const { dimension } = read;
    setSaving(true);
    try {
      if (editing) {
        // Only what changed; the weight is changed on the dimension's row, not here.
        const update: DimensionUpdate = {};
        if (dimension.name !== editing.name) update.name = dimension.name;
        if (dimension.measures !== editing.measures) update.measures = dimension.measures;
        if (JSON.stringify(dimension.anchors) !== JSON.stringify(editing.anchors)) update.anchors = dimension.anchors;
        if (Object.keys(update).length === 0) {
          onCancel();
          return;
        }
        const saved = await api.updateDimension(campaignId, editing.id, update);
        toast.success('Dimension saved', { description: `New reports score “${saved.name}” as you wrote it.` });
        onSaved(saved);
      } else {
        const saved = await api.addDimension(campaignId, dimension);
        toast.success('Dimension added', { description: `New reports in this campaign score “${saved.name}”.` });
        onSaved(saved);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The dimension wasn’t saved. Try again.');
      setSaving(false);
    }
  }

  const busy = saving || asking;

  return (
    <form onSubmit={save} noValidate className="space-y-4" aria-label={editing ? `Edit ${editing.name}` : 'Add a dimension'}>
      <div className={cn('grid gap-4', suggestion && 'lg:grid-cols-2 lg:items-start')}>
        {/* Phones: the fields, then the suggestion right under the AI button, then the levels (display: contents and
            order). Wide screens: the fields on the left, the suggestion beside them. */}
        <div className="contents lg:block lg:min-w-0 lg:space-y-4">
          <div className="order-1 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor={`${idPrefix}-name`}>Title</Label>
              <Counter value={draft.name.trim().length} max={DIMENSION_NAME_MAX} />
            </div>
            <Input
              id={`${idPrefix}-name`}
              value={draft.name}
              onChange={(e) => change({ name: e.target.value })}
              placeholder="Handling failing tests"
              autoComplete="off"
              aria-invalid={invalid('name') || undefined}
              disabled={saving}
            />
          </div>

          <div className="order-1 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor={`${idPrefix}-measures`}>How to measure it</Label>
              <Counter value={draft.measures.trim().length} max={MEASURES_MAX} />
            </div>
            <Textarea
              id={`${idPrefix}-measures`}
              value={draft.measures}
              onChange={(e) => change({ measures: e.target.value })}
              placeholder="What to look for in the candidate’s sessions: what they ask the agent for, what they check, what they push back on, and what a good answer looks like."
              className="min-h-32"
              aria-describedby={`${idPrefix}-measures-help`}
              aria-invalid={invalid('measures') || undefined}
              disabled={saving}
            />
            <p id={`${idPrefix}-measures-help`} className="text-xs text-muted-foreground">
              Be specific: this is what the evaluation reads. {MEASURES_MIN} to {MEASURES_MAX.toLocaleString('en-GB')} characters.
            </p>
          </div>

          <div className="order-2 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={enhance} disabled={busy}>
                {asking ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
                {asking ? 'Asking the AI…' : 'Enhance with AI'}
              </Button>
              <p className="text-xs text-muted-foreground">Rewrites your title and description into a clear dimension with 1, 3 and 5. Nothing is saved until you save.</p>
            </div>
            {enhanceError && (
              <p role="alert" className="text-sm text-danger">
                {enhanceError}
              </p>
            )}
            {used && (
              <p role="status" className="text-xs text-muted-foreground">
                The suggestion is in the form. Change anything you like, then save.
              </p>
            )}
          </div>

          <fieldset className="order-4 space-y-2" aria-describedby={`${idPrefix}-levels-help`}>
            <legend className="text-sm font-medium">
              What 1, 3 and 5 look like <span className="font-normal text-muted-foreground">(optional)</span>
            </legend>
            <p id={`${idPrefix}-levels-help`} className="text-xs text-muted-foreground">
              Fill in all three or none. Without them the evaluation uses a general 1 to 5 scale.
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {LEVELS.map((level) => (
                <div key={level} className="space-y-1">
                  <Label htmlFor={`${idPrefix}-anchor-${level}`} className="text-xs font-normal text-muted-foreground">
                    {level} · {LEVEL_LABEL[level]}
                  </Label>
                  <Textarea
                    id={`${idPrefix}-anchor-${level}`}
                    value={draft.anchors[level]}
                    onChange={(e) => change({ anchors: { ...draft.anchors, [level]: e.target.value } })}
                    className="min-h-20 text-sm"
                    aria-invalid={invalid('anchors') || undefined}
                    disabled={saving}
                  />
                </div>
              ))}
            </div>
          </fieldset>
        </div>

        {suggestion && <Suggestion suggestion={suggestion.answer} asked={suggestion.asked} onUse={applySuggestion} onKeep={() => setSuggestion(null)} />}
      </div>

      {!editing && (
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-weight`}>Weight</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={String(draft.weight)} onValueChange={(v) => change({ weight: Number(v) })} disabled={saving}>
              <SelectTrigger id={`${idPrefix}-weight`} className="w-24" aria-invalid={invalid('weight') || undefined}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WEIGHTS.map((w) => (
                  <SelectItem key={w} value={String(w)}>
                    {w}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">How much it counts in the overall score: 2 counts twice as much as 1.</p>
          </div>
        </div>
      )}

      {problem && (
        <p role="alert" className="text-sm text-danger">
          {problem.message}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {saving && <Loader2 className="animate-spin" aria-hidden />}
          {editing ? 'Save changes' : 'Add dimension'}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

// The AI's rewrite, next to the form (below it when narrow), with what was asked for reference.
function Suggestion({
  suggestion,
  asked,
  onUse,
  onKeep,
}: {
  suggestion: EnhancedDimension;
  asked: { name: string; measures: string };
  onUse: () => void;
  onKeep: () => void;
}) {
  return (
    <section aria-labelledby="ai-suggestion-title" aria-live="polite" className="order-3 min-w-0 space-y-3 lg:order-none rounded-xl border bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="ai-suggestion-title" className="inline-flex items-center gap-1.5 text-sm font-medium">
          <Sparkles className="size-3.5" aria-hidden />
          AI suggestion
        </h3>
        {!LIVE_DATA && <span className="rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground">Demo: made up by the mock, not the AI</span>}
      </div>
      <p className="text-xs text-muted-foreground">
        A rewrite of {asked.name ? `“${asked.name}”` : 'your description'}. Your own text stays in the form until you choose.
      </p>
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">Title</p>
        <p className="text-sm font-medium break-words">{suggestion.name}</p>
      </div>
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">How to measure it</p>
        <p className="text-sm leading-relaxed break-words whitespace-pre-line">{suggestion.measures}</p>
      </div>
      <AnchorCards anchors={suggestion.anchors} stacked />
      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="button" size="sm" onClick={onUse}>
          Use suggestion
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onKeep}>
          Keep mine
        </Button>
      </div>
    </section>
  );
}

// "12 / 60", turning red past the limit.
function Counter({ value, max }: { value: number; max: number }) {
  return (
    <span className={cn('text-xs tabular-nums', value > max ? 'text-danger' : 'text-muted-foreground')} aria-hidden>
      {value} / {max.toLocaleString('en-GB')}
    </span>
  );
}
