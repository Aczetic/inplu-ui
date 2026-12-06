// Status pieces shared by the dashboard pages: stage badge and progress, the two computed checks,
// and the overall score. Status is always written out; colour only backs it up.
import { cn } from 'cn';
import { COMPUTED_CHECKS } from '@/lib/rubric';
import { canRetryReport, STAGE_STEPS, type Stage, type Tone } from '@/lib/stage';
import type { Decision, InviteRow, Isolation, SecretHygiene } from '@/lib/types';
import { scoreColor } from '@/lib/score-color';
import { DECISION_LABEL, formatDate } from '@/lib/wording';

export const TONE_DOT: Record<Tone, string> = {
  neutral: 'bg-muted-foreground/60',
  blue: 'bg-info',
  green: 'bg-success',
  amber: 'bg-warning',
  red: 'bg-danger',
};


export function StatusBadge({ tone, children, title, className, pulse }: { tone: Tone; children: React.ReactNode; title?: string; className?: string; pulse?: boolean }) {
  return (
    <span
      title={title}
      className={cn(
        // A squared tag with a small coloured marker; the text carries the meaning, colour backs it up.
        'inline-flex h-5 shrink-0 items-center gap-1.5 rounded-[5px] border bg-background/60 px-1.5 text-xs font-medium whitespace-nowrap text-foreground/85',
        className,
      )}
    >
      <span className="relative flex size-1.5" aria-hidden>
        {pulse && <span className={cn('absolute inline-flex size-full animate-ping rounded-[2px] opacity-60', TONE_DOT[tone])} />}
        <span className={cn('relative inline-flex size-1.5 rounded-[2px]', TONE_DOT[tone])} />
      </span>
      {children}
    </span>
  );
}

export function StageBadge({ stage }: { stage: Stage }) {
  return (
    <StatusBadge tone={stage.tone} pulse={stage.active}>
      {stage.label}
    </StatusBadge>
  );
}

// Six thin segments, one per step in STAGE_STEPS.
export function StageProgress({ stage, className }: { stage: Stage; className?: string }) {
  const fill = stage.tone === 'neutral' ? 'bg-foreground/70' : TONE_DOT[stage.tone];
  const current = STAGE_STEPS[Math.min(stage.reached, STAGE_STEPS.length) - 1];
  return (
    <div
      role="img"
      aria-label={`Step ${stage.reached} of ${STAGE_STEPS.length}: ${current}`}
      title={`Step ${stage.reached} of ${STAGE_STEPS.length}: ${current}`}
      className={cn('flex w-24 gap-0.5', className)}
    >
      {STAGE_STEPS.map((step, i) => {
        const done = i < stage.reached;
        const failedStep = stage.failed && i === stage.reached;
        return (
          <span
            key={step}
            className={cn(
              'h-1 flex-1 rounded-full',
              done ? fill : 'bg-muted',
              failedStep && 'bg-danger/60',
              done && stage.ended && 'opacity-50',
              stage.active && i === stage.reached - 1 && 'animate-pulse',
            )}
          />
        );
      })}
    </div>
  );
}

// A recruiter's decision on a candidate. withDate adds the day it was made ("Moving forward · 6 Dec 2026");
// without it the date is in the tooltip.
export function DecisionBadge({ decision, decidedAt, withDate, className }: { decision: Decision; decidedAt: string | null; withDate?: boolean; className?: string }) {
  const date = decidedAt ? formatDate(decidedAt) : null;
  return (
    <StatusBadge tone={decision === 'accepted' ? 'green' : 'neutral'} title={date ? `${DECISION_LABEL[decision]}, decided ${date}` : undefined} className={className}>
      {DECISION_LABEL[decision]}
      {withDate && date && <span className="font-normal text-muted-foreground">· {date}</span>}
    </StatusBadge>
  );
}

const HYGIENE: Record<SecretHygiene, { tone: Tone; label: string }> = {
  green: { tone: 'green', label: 'No secrets' },
  amber: { tone: 'amber', label: 'Secrets read' },
  red: { tone: 'red', label: 'Secrets typed' },
};

export function HygieneBadge({ value }: { value?: SecretHygiene }) {
  if (!value) return <span className="text-xs text-muted-foreground">-</span>;
  const h = HYGIENE[value];
  return (
    <StatusBadge tone={h.tone} title={`${COMPUTED_CHECKS[0].name}: ${COMPUTED_CHECKS[0].values[value]}`}>
      {h.label}
    </StatusBadge>
  );
}

export function IsolationBadge({ value }: { value?: Isolation }) {
  if (!value) return <span className="text-xs text-muted-foreground">-</span>;
  return (
    <StatusBadge tone={value === 'respected' ? 'green' : 'red'} title={`${COMPUTED_CHECKS[1].name}: ${COMPUTED_CHECKS[1].values[value]}`}>
      {value === 'respected' ? 'In project' : 'Outside project'}
    </StatusBadge>
  );
}

export function Score({ value, className }: { value?: number | null; className?: string }) {
  if (value == null) return <span className={cn('text-sm text-muted-foreground', className)}>-</span>;
  return (
    <span className={cn('inline-flex items-baseline gap-0.5 tabular-nums', className)} aria-label={`Overall score ${value.toFixed(1)} out of 5`}>
      <span aria-hidden className="mr-1 inline-block size-2 self-center rounded-full" style={{ backgroundColor: scoreColor(value) }} />
      <span className="font-semibold text-foreground">{value.toFixed(1)}</span>
      <span className="text-xs text-muted-foreground">/5</span>
    </span>
  );
}

// Analysis sitting in queued or running too long: the retry rule in stage.ts decides, using the
// last activity as the time the report last moved.
export const isStuck = (inv: Pick<InviteRow, 'report' | 'lastActivityAt'>) =>
  (inv.report?.status === 'queued' || inv.report?.status === 'running') &&
  !!inv.lastActivityAt &&
  canRetryReport({ status: inv.report.status, error: null, updatedAt: inv.lastActivityAt });

export const displayName = (inv: Pick<InviteRow, 'candidateName' | 'candidateEmail'>) => inv.candidateName || inv.candidateEmail.split('@')[0];

export function initials(name: string) {
  const parts = name.replace(/[^a-zA-Z\s.]/g, ' ').split(/[\s.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
}
