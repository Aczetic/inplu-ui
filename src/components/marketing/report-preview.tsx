// "What you get" visual: a fuller report with grouped scores, a remark, evidence, a question for the next round and
// a security flag. (The "Ask about this candidate" chat sits in the column beside it, report-chat-demo.tsx.)
import { MessageSquareText, Quote } from 'lucide-react';
import { DEMO_FOLLOW_UP, DEMO_OVERALL, DEMO_SCORES } from '@/components/marketing/demo-report';
import { WINDOW_LOOK } from '@/components/marketing/window-look';
import { ScoreBar } from '@/components/marketing/score-bar';
import { StatusBadge } from '@/components/marketing/status-badge';
import { CATEGORIES, COMPUTED_CHECKS, DIMENSIONS, type CategoryId } from '@/lib/rubric';
import { cn } from '@/lib/utils';

const secretHygiene = COMPUTED_CHECKS.find((c) => c.id === 'secretHygiene');
const isolation = COMPUTED_CHECKS.find((c) => c.id === 'isolation');

// Every score comes with a remark on what the candidate actually did; one is shown here.
const DEMO_REMARK = 'Ran the tests after most changes, but twice moved on while one was still failing.';

// From sm the groups sit two a row, paired by size so neither side of a row has a gap: Specification and
// Ownership (two dimensions each), then Reasoning and Workflow (three each). Phones keep the rubric's order.
const PAIRED_ORDER: Record<CategoryId, string> = {
  specification: 'sm:order-1',
  ownership: 'sm:order-2',
  reasoning: 'sm:order-3',
  workflow: 'sm:order-4',
};

export function ReportPreview() {
  const categories = Object.entries(CATEGORIES) as [CategoryId, (typeof CATEGORIES)[CategoryId]][];
  return (
    <figure aria-label="Example report" className={cn(WINDOW_LOOK, 'bg-card')}>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b p-5 sm:p-6">
        <div>
          <p className="text-xs text-muted-foreground">Report · Jordan Reyes</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-5xl font-semibold tracking-tight tabular-nums">{DEMO_OVERALL.toFixed(1)}</span>
            <span className="text-sm text-muted-foreground">/ 5 overall</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge tone="warning">Secrets only in files the agent read</StatusBadge>
          <StatusBadge tone="success">{isolation?.values.respected}</StatusBadge>
        </div>
      </div>

      <div className="grid gap-x-8 gap-y-6 p-5 sm:grid-cols-2 sm:p-6">
        {categories.map(([id, category]) => (
          <div key={id} className={PAIRED_ORDER[id]}>
            <p className="text-xs font-medium text-muted-foreground">{category.name}</p>
            <div className="mt-3 space-y-3">
              {DIMENSIONS.filter((d) => d.category === id).map((d, i) => (
                <div key={d.id}>
                  <ScoreBar label={d.name} score={DEMO_SCORES[d.id]} delay={0.1 + i * 0.06} />
                  {d.id === 'verification' && <p className="mt-1.5 text-xs text-pretty text-muted-foreground">{DEMO_REMARK}</p>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-3 border-t p-5 sm:p-6">
        <div className="rounded-xl border p-4">
          <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Quote aria-hidden className="size-3.5" />
            Evidence
          </p>
          <p className="mt-2 text-sm text-balance">
            <span className="text-muted-foreground">Session 2 · turn 14 · </span>
            Verification: moved on while a test was still failing.
          </p>
        </div>
        <div className="rounded-xl border bg-muted/40 p-4">
          <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <MessageSquareText aria-hidden className="size-3.5" />
            Question for the next round
          </p>
          <p className="mt-2 text-sm text-balance">{DEMO_FOLLOW_UP}</p>
        </div>
        <div className="rounded-xl border border-warning/40 p-4">
          <p className="text-xs font-medium">Security flag</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {secretHygiene?.values.amber}. Session 2, masked as <span className="font-mono text-foreground">sk_****3f9a</span>.
          </p>
        </div>
      </div>
      <figcaption className="sr-only">Example only. Names and scores are made up.</figcaption>
    </figure>
  );
}
