'use client';

// "Ask AI" above a campaign's candidates (the campaign page's ranking, and the Candidates table when it shows one
// campaign): a request in plain words goes to POST /admin/campaigns/:id/ai-filter (src/lib/ai-filter.ts), and the
// list then shows only the candidates in the answer, in its order, each with its reason. The answer can take up to
// ~45 seconds. Errors (too many requests, too long, not set up) are the backend's own plain messages.
import { Loader2, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AI_FILTER_QUERY_MAX, checkAiFilterQuery, type ActiveAiFilter } from '@/lib/ai-filter';
import { api } from '@/lib/api';
import { LIVE_DATA } from '@/lib/live/mode';
import { plural } from '@/lib/stage';

export function AskAi({
  campaignId,
  active,
  shown,
  onChange,
  className,
}: {
  campaignId: string;
  active: ActiveAiFilter | null; // the filter in use, if any
  shown: number; // how many of its candidates the list could show (ids not loaded are left out)
  onChange: (filter: ActiveAiFilter | null) => void;
  className?: string;
}) {
  const [query, setQuery] = useState(active?.query ?? '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const asked = query.trim();
    const invalid = checkAiFilterQuery(asked);
    if (invalid) {
      setProblem(invalid);
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const result = await api.aiFilter(campaignId, asked);
      onChange({ campaignId, query: asked, result });
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'The AI filter couldn’t answer. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  }

  function clear() {
    onChange(null);
    setQuery('');
    setProblem(null);
  }

  const id = `ask-ai-${campaignId}`;
  return (
    <div className={className}>
      <form onSubmit={ask} className="flex flex-col gap-2 sm:flex-row sm:items-center" role="search" aria-label="Ask AI about these candidates">
        <div className="relative min-w-0 flex-1">
          <Sparkles className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <label htmlFor={id} className="sr-only">
            Ask AI which candidates to show
          </label>
          <Input
            id={id}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setProblem(null);
            }}
            maxLength={AI_FILTER_QUERY_MAX}
            placeholder="Show candidates who…"
            className="pl-8"
            autoComplete="off"
            disabled={busy}
            aria-invalid={problem ? true : undefined}
            aria-describedby={`${id}-status`}
          />
        </div>
        <Button type="submit" size="default" variant="outline" disabled={busy} className="shrink-0">
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
          Ask AI
        </Button>
      </form>
      <div id={`${id}-status`} aria-live="polite" className="mt-1.5 space-y-1 empty:hidden">
        {busy && <p className="text-xs text-muted-foreground">Looking through the reports… This can take up to a minute.</p>}
        {!busy && problem && (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        )}
        {!busy && active && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <p className="min-w-0 break-words">
              Showing {plural(shown, 'candidate')} for: <span className="font-medium">“{active.query}”</span>
            </p>
            <Button type="button" size="xs" variant="ghost" onClick={clear}>
              <X aria-hidden />
              Clear
            </Button>
            {!LIVE_DATA && <span className="rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground">Demo: a keyword match, not AI</span>}
          </div>
        )}
        {!busy && active?.result.note && <p className="text-xs text-muted-foreground">{active.result.note}</p>}
        {!busy && !active && !problem && (
          <p className="text-xs text-muted-foreground">
            For example: strong on verification but weak on scope control, with no secret issues. The AI reads scores and report summaries, never prompts.
          </p>
        )}
      </div>
    </div>
  );
}
