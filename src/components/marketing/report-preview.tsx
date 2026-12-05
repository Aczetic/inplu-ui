// "What you get" visual: a fuller report with grouped scores, a follow-up question and a security flag.
import { EyeOff, MessageSquareText } from 'lucide-react';
import { DEMO_FOLLOW_UP, DEMO_OVERALL, DEMO_SCORES } from '@/components/marketing/demo-report';
import { ScoreBar } from '@/components/marketing/score-bar';
import { StatusBadge } from '@/components/marketing/status-badge';
import { CATEGORIES, COMPUTED_CHECKS, DIMENSIONS, type CategoryId } from '@/lib/rubric';

const secretHygiene = COMPUTED_CHECKS.find((c) => c.id === 'secretHygiene');
const isolation = COMPUTED_CHECKS.find((c) => c.id === 'isolation');

export function ReportPreview() {
  const categories = Object.entries(CATEGORIES) as [CategoryId, (typeof CATEGORIES)[CategoryId]][];
  return (
    <figure aria-label="Example report" className="rounded-2xl border bg-card shadow-[0_24px_48px_-28px_rgb(0_0_0/0.2)]">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b p-5 sm:p-6">
        <div>
          <p className="text-xs text-muted-foreground">Report · Jordan Reyes</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-5xl font-semibold tracking-tight tabular-nums">{DEMO_OVERALL.toFixed(1)}</span>
            <span className="text-sm text-muted-foreground">/ 5 overall</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge tone="warning">Secret hygiene: amber</StatusBadge>
          <StatusBadge tone="success">{isolation?.values.respected}</StatusBadge>
        </div>
      </div>

      <div className="grid gap-x-8 gap-y-6 p-5 sm:grid-cols-2 sm:p-6">
        {categories.map(([id, category]) => (
          <div key={id}>
            <p className="font-mono text-[11px] tracking-wide text-muted-foreground uppercase">{category.name}</p>
            <div className="mt-3 space-y-3">
              {DIMENSIONS.filter((d) => d.category === id).map((d, i) => (
                <ScoreBar key={d.id} label={d.name} score={DEMO_SCORES[d.id]} delay={0.1 + i * 0.06} />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-3 border-t p-5 sm:p-6">
        <div className="rounded-xl border bg-muted/40 p-4">
          <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <MessageSquareText aria-hidden className="size-3.5" />
            Follow-up question for the interview
          </p>
          <p className="mt-2 text-sm text-pretty">{DEMO_FOLLOW_UP}</p>
        </div>
        <div className="rounded-xl border border-warning/40 p-4">
          <p className="text-xs font-medium">Security flag</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {secretHygiene?.values.amber}. Session 2, masked as <span className="font-mono text-foreground">sk_****3f9a</span>.
          </p>
        </div>
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <EyeOff aria-hidden className="size-3.5" />
          Prompts are not part of the report.
        </p>
      </div>
      <figcaption className="sr-only">Example only. Names and scores are made up.</figcaption>
    </figure>
  );
}
