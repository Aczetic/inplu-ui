// Hero visual: a small, stylised candidate report card built from the rubric.
import { DEMO_OVERALL, DEMO_SCORES } from '@/components/marketing/demo-report';
import { ScoreBar } from '@/components/marketing/score-bar';
import { StatusBadge } from '@/components/marketing/status-badge';
import { COMPUTED_CHECKS, DIMENSIONS } from '@/lib/rubric';

const isolation = COMPUTED_CHECKS.find((c) => c.id === 'isolation');

export function HeroReportCard() {
  return (
    <figure aria-label="Example candidate report" className="relative">
      <div aria-hidden className="absolute -inset-x-6 -inset-y-8 -z-10 rounded-[2rem] bg-[radial-gradient(ellipse_at_top,var(--muted),transparent_70%)]" />
      <div className="rounded-2xl border bg-card p-5 shadow-[0_1px_0_0_var(--border),0_24px_48px_-24px_rgb(0_0_0/0.18)] sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span aria-hidden className="grid size-9 place-items-center rounded-full bg-muted text-xs font-medium">
              JR
            </span>
            <div>
              <p className="text-sm font-medium">Jordan Reyes</p>
              <p className="text-xs text-muted-foreground">4 sessions shared</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-3xl font-semibold tracking-tight tabular-nums">{DEMO_OVERALL.toFixed(1)}</p>
            <p className="text-xs text-muted-foreground">overall, out of 5</p>
          </div>
        </div>

        <div className="mt-6 space-y-3">
          {DIMENSIONS.map((d, i) => (
            <ScoreBar key={d.id} label={d.name} score={DEMO_SCORES[d.id]} delay={0.15 + i * 0.05} />
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-2 border-t pt-4">
          <StatusBadge tone="success">Secret hygiene: green</StatusBadge>
          <StatusBadge tone="success">{isolation?.values.respected}</StatusBadge>
        </div>
      </div>
      <figcaption className="sr-only">Example only. Names and scores are made up.</figcaption>
    </figure>
  );
}
