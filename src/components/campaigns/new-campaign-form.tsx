'use client';

// Create a campaign: name, role, the text candidates see, when it stops taking candidates (an end date and a
// candidate limit, both optional: limits-fields.tsx), and which rubric dimensions it scores (all by default, at
// least MIN_CAMPAIGN_DIMENSIONS; weights and custom dimensions are edited on the campaign's page afterwards:
// rubric-editor.tsx). A preview shows what the careers-page link will show.
import { ArrowLeft, Check, Info, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FadeIn } from '@/components/dashboard/motion';
import { PageHeader, Panel } from '@/components/dashboard/page-header';
import { invalidate, useCampaigns, useMe } from '@/components/dashboard/use-data';
import { useSettled } from '@/components/dashboard/use-settled';
import { roleSuggestions } from '@/lib/account';
import { api } from '@/lib/api';
import { LimitsFields, NO_LIMITS, readDraft, type LimitsDraft } from './limits-fields';
import { CATEGORIES, DIMENSIONS, MIN_CAMPAIGN_DIMENSIONS, type CategoryId, type Dimension, type DimensionId } from '@/lib/rubric';

// Candidates share past sessions they choose; there's no set task.
const DEFAULT_TEXT =
  'Thanks for applying. For this role we look at how you work with coding agents, using a few of your past sessions. Install the plugin below and choose which sessions to share. Nothing is shared unless you pick it.';

const categoryIds = Object.keys(CATEGORIES) as CategoryId[];

export function NewCampaignForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [text, setText] = useState(DEFAULT_TEXT);
  const [chosen, setChosen] = useState<Set<DimensionId>>(() => new Set(DIMENSIONS.map((d) => d.id)));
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

  const tooFew = chosen.size < MIN_CAMPAIGN_DIMENSIONS;

  // Both update from the latest set (not the one from this render), so quick clicks never undo each other.
  function toggle(id: DimensionId) {
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Select or clear every dimension in one category.
  function setCategory(cat: CategoryId, on: boolean) {
    setChosen((prev) => {
      const next = new Set(prev);
      for (const d of DIMENSIONS) {
        if (d.category !== cat) continue;
        if (on) next.add(d.id);
        else next.delete(d.id);
      }
      return next;
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (tooFew) return;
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
        dimensions: [...chosen],
        expiresAt: read.limits.expiresAt,
        maxCandidates: read.limits.maxCandidates,
      });
      toast.success('Campaign created', {
        description: 'Share its link on your careers page. Weights and your own dimensions are under Rubric on its page.',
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
                {chosen.size} of {DIMENSIONS.length} selected
              </span>
            }
            bodyClassName="space-y-6 p-4 sm:p-5"
          >
            <p className="text-sm text-muted-foreground">
              Choose what this opening is scored on. The overall score averages only these.
            </p>
            <p className="flex items-start gap-1.5 rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              <Info className="mt-px size-3.5 shrink-0" aria-hidden />
              <span>
                After you create the campaign, its page is where you change the weights and add dimensions of your own (with help from the AI if you
                like). You can change the rubric at any time; reports already written keep the rubric they were scored with.
              </span>
            </p>
            {categoryIds.map((cat) => {
              const dims = DIMENSIONS.filter((d) => d.category === cat);
              const all = dims.every((d) => chosen.has(d.id));
              const none = dims.every((d) => !chosen.has(d.id));
              return (
                <div key={cat} role="group" aria-labelledby={`category-${cat}`} className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 id={`category-${cat}`} className="text-sm font-medium">
                      {CATEGORIES[cat].name}
                      <span className="ml-2 hidden font-normal text-muted-foreground sm:inline">{CATEGORIES[cat].description}</span>
                    </h3>
                    <div className="flex shrink-0 gap-1">
                      <Button type="button" variant="ghost" size="xs" disabled={all} onClick={() => setCategory(cat, true)} aria-label={`Select all ${CATEGORIES[cat].name} dimensions`}>
                        Select all
                      </Button>
                      <Button type="button" variant="ghost" size="xs" disabled={none} onClick={() => setCategory(cat, false)} aria-label={`Clear ${CATEGORIES[cat].name} dimensions`}>
                        Clear
                      </Button>
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {dims.map((d) => (
                      <DimensionToggle key={d.id} d={d} on={chosen.has(d.id)} onToggle={() => toggle(d.id)} />
                    ))}
                  </div>
                </div>
              );
            })}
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
            <Button type="submit" className="w-full" disabled={tooFew || busy}>
              {busy && <Loader2 className="animate-spin" aria-hidden />}
              Create campaign
            </Button>
            {tooFew && (
              <p className="text-center text-xs text-danger" role="status">
                Choose at least {MIN_CAMPAIGN_DIMENSIONS} dimensions to create the campaign.
              </p>
            )}
          </div>
        </div>
      </form>
    </FadeIn>
  );
}

// A dimension as a checkbox card: name, what it measures and its weight.
function DimensionToggle({ d, on, onToggle }: { d: Dimension; on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      onClick={onToggle}
      className={cn(
        'flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
        on ? 'border-foreground/25 bg-muted/40' : 'hover:bg-muted/30',
      )}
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
          <span className="text-sm font-medium">{d.name}</span>
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">Weight {d.weight}</span>
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{d.measures}</span>
      </span>
    </button>
  );
}
