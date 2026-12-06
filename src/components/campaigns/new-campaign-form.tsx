'use client';

// Create a campaign: name, role, the text candidates see, when it stops taking candidates (an end date and a
// candidate limit, both optional: limits-fields.tsx), and which rubric dimensions it scores, picked from the account's
// library (eval-backend docs/ACCOUNTS.md "Rubric library per account"; GET /admin/rubric): the built-ins (all picked
// at first), then the account's own. Each picked one gets a weight, prefilled with its default (built-ins: the
// rubric's, the account's own: 1). 3 to 20 picks (checkPicks in src/lib/dimensions.ts), sent as { key, weight } in the
// order shown. Dimensions are written on the Rubric page (opened in a new tab so this form isn't lost; the list
// reloads when the window gets focus back). A preview shows what the careers-page link will show.
import { ArrowLeft, Check, ExternalLink, Info, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FadeIn } from '@/components/dashboard/motion';
import { PageHeader, Panel } from '@/components/dashboard/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { invalidate, useCampaigns, useLibrary, useMe } from '@/components/dashboard/use-data';
import { useSettled } from '@/components/dashboard/use-settled';
import { roleSuggestions } from '@/lib/account';
import { api } from '@/lib/api';
import { checkPicks, MAX_CAMPAIGN_DIMENSIONS, MIN_CAMPAIGN_DIMENSIONS } from '@/lib/dimensions';
import { CATEGORIES, DIMENSIONS, dimension, type CategoryId } from '@/lib/rubric';
import type { DimensionPick, LibraryDimension } from '@/lib/types';
import { LimitsFields, NO_LIMITS, readDraft, type LimitsDraft } from './limits-fields';
import { WeightSelect } from './weight-select';

// Candidates share past sessions they choose; there's no set task.
const DEFAULT_TEXT =
  'Thanks for applying. For this role we look at how you work with coding agents, using a few of your past sessions. Install the plugin below and choose which sessions to share. Nothing is shared unless you pick it.';

const categoryIds = Object.keys(CATEGORIES) as CategoryId[];

export function NewCampaignForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [text, setText] = useState(DEFAULT_TEXT);
  // The library, and what is picked from it: key → weight. Every built-in starts picked at its default weight (the
  // built-ins are known before the library loads: src/lib/rubric.ts).
  const { library, loading: libraryLoading, error: libraryError, reload: reloadLibrary } = useLibrary();
  const [picked, setPicked] = useState<Map<string, number>>(() => new Map(DIMENSIONS.map((d) => [d.id, d.weight])));
  const [limits, setLimits] = useState<LimitsDraft>(NO_LIMITS);
  const [limitsProblem, setLimitsProblem] = useState<{ text: string; field: 'date' | 'max' } | null>(null);
  const [busy, setBusy] = useState(false);
  // Role suggestions: the account's roles (Settings > Roles), then roles its campaigns already use.
  const { me } = useMe();
  const { campaigns } = useCampaigns();
  const roles = useMemo(() => roleSuggestions(me?.roles ?? [], campaigns.map((c) => c.role)), [me, campaigns]);
  // The preview follows the fields once typing pauses, so it doesn't flicker on every keystroke.
  const [previewRole] = useSettled(role.trim());
  const [previewText] = useSettled(text.trim());

  // Back from the Rubric page (opened in another tab): show the library as it is now.
  useEffect(() => {
    window.addEventListener('focus', reloadLibrary);
    return () => window.removeEventListener('focus', reloadLibrary);
  }, [reloadLibrary]);

  const builtins = library.filter((d) => d.builtin);
  const own = library.filter((d) => !d.builtin);
  // What is sent: the picks in the order shown (built-ins, then the account's own); keys no longer in the library drop out.
  const picks: DimensionPick[] = library.filter((d) => picked.has(d.key)).map((d) => ({ key: d.key, weight: picked.get(d.key) ?? d.defaultWeight }));
  const picksProblem = libraryLoading ? null : checkPicks(picks);

  // Every change works on the latest map (not the one from this render), so quick clicks never undo each other.
  function setPick(d: LibraryDimension, on: boolean, weight = d.defaultWeight) {
    setPicked((prev) => {
      const next = new Map(prev);
      if (on) next.set(d.key, weight);
      else next.delete(d.key);
      return next;
    });
  }

  // Pick or clear every built-in in one category (a weight already chosen stays).
  function setCategory(dims: LibraryDimension[], on: boolean) {
    setPicked((prev) => {
      const next = new Map(prev);
      for (const d of dims) {
        if (on) next.set(d.key, prev.get(d.key) ?? d.defaultWeight);
        else next.delete(d.key);
      }
      return next;
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (libraryLoading || picksProblem) return;
    const read = readDraft(limits);
    if ('problem' in read) {
      setLimitsProblem({ text: read.problem, field: read.field });
      document.getElementById(`new-campaign-${read.field}`)?.focus();
      return;
    }
    setLimitsProblem(null);
    setBusy(true);
    try {
      const campaign = await api.createCampaign({
        name,
        role,
        candidateText: text,
        dimensions: picks,
        expiresAt: read.limits.expiresAt,
        maxCandidates: read.limits.maxCandidates,
      });
      toast.success('Campaign created', {
        description: 'Share its link on your careers page. You can change its rubric under Rubric on its page.',
      });
      invalidate();
      router.push(`/dashboard/campaigns/${campaign.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The campaign couldn't be created. Try again.");
      setBusy(false);
    }
  }

  return (
    <FadeIn className="space-y-6">
      <div className="space-y-4">
        <Link href="/dashboard/campaigns" className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="size-3.5" aria-hidden />
          Campaigns
        </Link>
        <PageHeader title="New campaign" description="Each campaign is one opening, with its own link and rubric." />
      </div>

      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <div className="min-w-0 space-y-6">
          <Panel title="The opening" bodyClassName="space-y-4 p-4 sm:p-5">
            <div className="space-y-1.5">
              <Label htmlFor="campaign-name">Campaign Name</Label>
              <Input id="campaign-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Senior Backend Engineer, Q1" autoComplete="off" />
              <p className="text-xs text-muted-foreground">Only your team sees this.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="campaign-role">Role</Label>
              <Input id="campaign-role" list="campaign-roles" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Backend Engineer" autoComplete="off" />
              <datalist id="campaign-roles">
                {roles.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="campaign-text">Message for the candidates</Label>
              <Textarea id="campaign-text" value={text} onChange={(e) => setText(e.target.value)} className="min-h-24" aria-describedby="campaign-text-help" />
              <p id="campaign-text-help" className="text-xs text-muted-foreground">
                Shown to candidates who open the campaign’s link, above the form where they enter their email.
              </p>
            </div>
          </Panel>

          <Panel title="When it stops taking candidates" bodyClassName="space-y-3 p-4 sm:p-5">
            <LimitsFields
              idPrefix="new-campaign"
              value={limits}
              onChange={(next) => {
                setLimits(next);
                setLimitsProblem(null);
              }}
              invalid={limitsProblem?.field}
              disabled={busy}
            />
            {limitsProblem && (
              <p role="alert" className="text-sm text-danger">
                {limitsProblem.text}
              </p>
            )}
            <p className="text-xs text-muted-foreground">You can change both later on the campaign’s page.</p>
          </Panel>

          <Panel
            title="Rubric"
            action={
              <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
                {picks.length} picked
              </span>
            }
            bodyClassName="space-y-6 p-4 sm:p-5"
          >
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Pick {MIN_CAMPAIGN_DIMENSIONS} to {MAX_CAMPAIGN_DIMENSIONS} dimensions from your library and how much each counts. The overall score is the weighted
                average of the picked ones: weight 2 counts twice as much as 1.
              </p>
              <p className="flex items-start gap-1.5 rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                <Info className="mt-px size-3.5 shrink-0" aria-hidden />
                <span>
                  To write a dimension of your own or edit one, use the{' '}
                  <Link href="/dashboard/rubric" target="_blank" rel="noopener" className="inline-flex items-center gap-0.5 text-foreground underline underline-offset-2">
                    Rubric page
                    <ExternalLink className="size-3" aria-hidden />
                    <span className="sr-only">(opens in a new tab)</span>
                  </Link>
                  ; it shows up here when you come back. After you create the campaign, you can change weights, remove dimensions and add more from its page.
                </span>
              </p>
            </div>

            {libraryLoading ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-20 rounded-lg" />
                ))}
              </div>
            ) : libraryError && library.length === 0 ? (
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                Your rubric library couldn&apos;t be loaded.
                <Button type="button" size="xs" variant="outline" onClick={reloadLibrary}>
                  Try again
                </Button>
              </div>
            ) : (
              <>
                {categoryIds.map((cat) => {
                  const dims = builtins.filter((d) => dimension(d.key)?.category === cat);
                  if (dims.length === 0) return null;
                  const all = dims.every((d) => picked.has(d.key));
                  const none = dims.every((d) => !picked.has(d.key));
                  return (
                    <div key={cat} role="group" aria-labelledby={`category-${cat}`} className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 id={`category-${cat}`} className="text-sm font-medium">
                          {CATEGORIES[cat].name}
                          <span className="ml-2 hidden font-normal text-muted-foreground sm:inline">{CATEGORIES[cat].description}</span>
                        </h3>
                        <div className="flex shrink-0 gap-1">
                          <Button type="button" variant="ghost" size="xs" disabled={all} onClick={() => setCategory(dims, true)} aria-label={`Pick all ${CATEGORIES[cat].name} dimensions`}>
                            Select all
                          </Button>
                          <Button type="button" variant="ghost" size="xs" disabled={none} onClick={() => setCategory(dims, false)} aria-label={`Clear ${CATEGORIES[cat].name} dimensions`}>
                            Clear
                          </Button>
                        </div>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {dims.map((d) => (
                          <DimensionPicker key={d.key} d={d} weight={picked.get(d.key)} onChange={(on, weight) => setPick(d, on, weight)} />
                        ))}
                      </div>
                    </div>
                  );
                })}

                <div role="group" aria-labelledby="category-own" className="space-y-2">
                  <h3 id="category-own" className="text-sm font-medium">
                    Your dimensions
                    <span className="ml-2 hidden font-normal text-muted-foreground sm:inline">Written by your team on the Rubric page</span>
                  </h3>
                  {own.length === 0 ? (
                    <p className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
                      None yet. Write one on the Rubric page to score something the built-in dimensions don&apos;t cover.
                    </p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {own.map((d) => (
                        <DimensionPicker key={d.key} d={d} weight={picked.get(d.key)} onChange={(on, weight) => setPick(d, on, weight)} />
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </Panel>
        </div>

        <div className="space-y-4 lg:sticky lg:top-20">
          <Panel title="What candidates see" bodyClassName="space-y-2 p-4">
            <div className="rounded-lg border bg-background p-4">
              <p className="text-xs text-muted-foreground">For candidates</p>
              <p className="mt-0.5 font-semibold tracking-tight break-words">
                <span className={cn(!previewRole && 'text-muted-foreground')}>{previewRole || 'Role'}</span> at {me?.company || 'Your company'}
              </p>
              {previewText && <p className="mt-2 text-sm leading-relaxed break-words whitespace-pre-line text-foreground/85">{previewText}</p>}
              <div className="mt-4 space-y-1.5" aria-hidden>
                <div className="h-2 w-24 rounded-full bg-muted" />
                <div className="h-2 w-40 rounded-full bg-muted" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Your company name from Settings goes in the heading. Candidates then enter their email and get their invite code by email.</p>
          </Panel>

          <div className="space-y-2">
            <Button type="submit" className="w-full" disabled={libraryLoading || Boolean(picksProblem) || busy}>
              {busy && <Loader2 className="animate-spin" aria-hidden />}
              Create campaign
            </Button>
            {picksProblem && (
              <p className="text-center text-xs text-danger" role="status">
                {picksProblem}
              </p>
            )}
          </div>
        </div>
      </form>
    </FadeIn>
  );
}

// A library dimension as a checkbox card (name, Built-in or Yours, what it measures) and, once picked, its weight.
// weight: undefined when not picked.
function DimensionPicker({ d, weight, onChange }: { d: LibraryDimension; weight: number | undefined; onChange: (on: boolean, weight?: number) => void }) {
  const on = weight !== undefined;
  return (
    <div className={cn('rounded-lg border transition-colors', on ? 'border-foreground/25 bg-muted/40' : 'hover:bg-muted/30')}>
      <button
        type="button"
        role="checkbox"
        aria-checked={on}
        onClick={() => onChange(!on)}
        className="flex w-full items-start gap-3 rounded-lg p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className={cn(
            'mt-0.5 grid size-4 shrink-0 place-items-center rounded-[4px] border transition-colors',
            on ? 'border-foreground bg-foreground text-background' : 'border-input',
          )}
          aria-hidden
        >
          {on && <Check className="size-3" strokeWidth={3} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium break-words">{d.name}</span>
            {!on && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">Weight {d.defaultWeight}</span>}
          </span>
          <span className="mt-0.5 line-clamp-3 block text-xs leading-relaxed break-words text-muted-foreground">{d.measures}</span>
        </span>
      </button>
      {on && (
        <div className="flex items-center gap-2 px-3 pb-3 pl-10">
          <span className="text-xs text-muted-foreground" aria-hidden>
            Weight
          </span>
          <WeightSelect value={weight} onChange={(w) => onChange(true, w)} label={`Weight of ${d.name}`} />
        </div>
      )}
    </div>
  );
}
