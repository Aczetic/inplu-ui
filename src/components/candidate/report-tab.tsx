'use client';

// The Report tab: the finished report, or what is happening instead (no report yet, in progress, failed).
import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, FileClock, Info, Loader2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CountUp, StaggerItem, StaggerList } from '@/components/dashboard/motion';
import { EmptyState } from '@/components/dashboard/page-header';
import { StatusBadge } from '@/components/dashboard/status';
import { api } from '@/lib/api';
import { CATEGORIES, COMPUTED_CHECKS, dimension, reportDimensions, reportOverall, type CategoryId, type Dimension, type ScoredDimension } from '@/lib/rubric';
import { scoreColor } from '@/lib/score-color';
import { canRetryReport, plural, type Stage, type Tone } from '@/lib/stage';
import type { Isolation, Report, ReportRow, SecretHygiene } from '@/lib/types';
import { errorWords, formatDateTime, timeAgo } from '@/lib/wording';
import { ReportChat } from './report-chat';
import { ScoreRadar } from './score-radar';
import { PRESS, SectionTitle, where } from './shared';

// `dimensions`: the campaign's chosen dimensions; without a campaign, all of them.
// `canRetry`: the account is an editor or above in the campaign (src/lib/account.ts); viewers get no Retry.
export function ReportTab({
  report,
  stage,
  inviteId,
  dimensions,
  canRetry,
  onChanged,
}: {
  report: ReportRow | null;
  stage: Stage;
  inviteId: string;
  dimensions?: string[];
  canRetry: boolean;
  onChanged: () => void;
}) {
  if (!report) return <NoReport stage={stage} />;
  if (report.status === 'done' && report.report) return <ReportView report={report.report} inviteId={inviteId} dimensions={dimensions} />;
  if (report.status === 'failed') return <Failed row={report} inviteId={inviteId} canRetry={canRetry} onChanged={onChanged} />;
  return <InProgress row={report} inviteId={inviteId} canRetry={canRetry} onChanged={onChanged} />;
}

// ----- States -----

function NoReport({ stage }: { stage: Stage }) {
  const text = stage.ended
    ? 'This invite closed before the candidate submitted, so no report will be written.'
    : 'The report is written once the candidate submits their sessions. Shared sessions show in the Sessions tab as they arrive.';
  return (
    <EmptyState icon={<FileClock />} title="No report yet" className="rounded-xl border border-dashed">
      {text}
    </EmptyState>
  );
}

function RetryButton({ inviteId, onChanged, label = 'Retry evaluation' }: { inviteId: string; onChanged: () => void; label?: string }) {
  const [busy, setBusy] = useState(false);
  async function retry() {
    setBusy(true);
    try {
      await api.retryReport(inviteId);
      toast.success('Evaluation restarted');
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button size="sm" className={PRESS} onClick={retry} disabled={busy}>
      {busy ? <Loader2 className="animate-spin" aria-hidden /> : <RotateCcw aria-hidden />}
      {label}
    </Button>
  );
}

function InProgress({ row, inviteId, canRetry, onChanged }: { row: ReportRow; inviteId: string; canRetry: boolean; onChanged: () => void }) {
  const stuck = canRetryReport(row);
  const status = row.status === 'running' ? `Started ${timeAgo(row.updatedAt)}` : `Queued ${timeAgo(row.updatedAt)}`;
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-info motion-reduce:animate-none" aria-hidden />
          <div>
            <p className="text-sm font-medium">Evaluation in progress</p>
            <p className="text-sm text-muted-foreground">
              {status}. Reports usually take a few minutes; this page updates on its own.
              {stuck && (canRetry ? ' This one has been waiting longer than it should, so you can restart it.' : ' This one has been waiting longer than it should.')}
            </p>
          </div>
        </div>
        {stuck && canRetry && <RetryButton inviteId={inviteId} onChanged={onChanged} />}
      </div>
      <div className="grid gap-4 md:grid-cols-[200px_1fr]">
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
      <div className="space-y-2">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-10 rounded-lg" />
        ))}
      </div>
    </div>
  );
}

function Failed({ row, inviteId, canRetry, onChanged }: { row: ReportRow; inviteId: string; canRetry: boolean; onChanged: () => void }) {
  const retry = canRetry && canRetryReport(row);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-danger/30 bg-danger/5 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
        <div>
          <p className="text-sm font-medium">The report couldn&apos;t be written</p>
          <p className="text-sm text-muted-foreground">{errorWords(row.error)}</p>
          <p className="mt-1 text-xs text-muted-foreground">Failed {timeAgo(row.updatedAt)}. The candidate&apos;s sessions are safe and don&apos;t need to be shared again.</p>
        </div>
      </div>
      {retry && <RetryButton inviteId={inviteId} onChanged={onChanged} />}
    </div>
  );
}

// ----- The finished report -----

const HYGIENE_TONE: Record<SecretHygiene, Tone> = { green: 'green', amber: 'amber', red: 'red' };
const ISOLATION_TONE: Record<Isolation, Tone> = { respected: 'green', violated: 'red' };

function ReportView({ report, inviteId, dimensions }: { report: Report; inviteId: string; dimensions?: string[] }) {
  const { evaluation } = report;
  // The dimensions it was scored on: its own rubric (names, weights, custom ones) when it has one; otherwise the
  // built-in rubric, limited to the campaign's dimensions. The overall score averages just those.
  const dims = reportDimensions(report.rubric, dimensions);
  const overall = reportOverall(report, dimensions);
  const custom = dims.filter((d) => !d.builtin);
  const sessions = report.transcripts.length;

  return (
    <div className="space-y-8">
      {/* Overall score, chart and the two computed checks */}
      <section className="grid gap-4 rounded-xl border bg-card p-4 md:grid-cols-[minmax(0,1fr)_300px] md:items-center">
        <div className="space-y-4">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Overall score</p>
            {overall != null ? (
              <p className="mt-1 flex items-baseline gap-1 tabular-nums" aria-label={`${overall.toFixed(1)} out of 5`}>
                <span style={{ color: scoreColor(overall) }}>
                  <CountUp value={overall} decimals={1} className="text-5xl font-semibold tracking-tight" />
                </span>
                <span className="text-lg text-muted-foreground">/5</span>
              </p>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">Not scored</p>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              {dimensions
                ? `Weighted across the ${plural(dims.length, 'dimension')} this campaign scores, from ${plural(sessions, 'session')}.`
                : `Weighted across ${plural(dims.length, 'dimension')}, from ${plural(sessions, 'session')}.`}
            </p>
          </div>
          <div className="space-y-3">
            <Check
              name={COMPUTED_CHECKS[0].name}
              tone={HYGIENE_TONE[report.secretHygiene]}
              value={COMPUTED_CHECKS[0].values[report.secretHygiene]}
              note={evaluation.secretHygieneNote}
            />
            <Check
              name={COMPUTED_CHECKS[1].name}
              tone={ISOLATION_TONE[report.isolation]}
              value={COMPUTED_CHECKS[1].values[report.isolation]}
              note={evaluation.isolationNote}
            />
          </div>
        </div>
        <ScoreRadar scores={evaluation.scores} dimensions={dims} />
      </section>

      <section>
        <SectionTitle>Summary</SectionTitle>
        <p className="max-w-prose text-sm leading-relaxed text-foreground/90">{evaluation.summary}</p>
        {report.condenseLevel > 0 && (
          <p className="mt-3 flex max-w-prose items-start gap-1.5 text-xs text-muted-foreground">
            <Info className="mt-px size-3.5 shrink-0" aria-hidden />
            These sessions were long, so they were shortened before evaluation (level {report.condenseLevel}). Some detail from
            the middle of the work may not be reflected.
          </p>
        )}
      </section>

      <section>
        <SectionTitle description="Each score is out of 5, with what the candidate did. The smaller line is what that level looks like in the rubric.">Scores</SectionTitle>
        <div className="space-y-6">
          {(Object.keys(CATEGORIES) as CategoryId[]).map((cat) => {
            const inCategory = dims.filter((d) => d.builtin?.category === cat);
            if (inCategory.length === 0) return null;
            return (
              <div key={cat}>
                <div className="mb-2 flex items-baseline gap-2">
                  <h4 className="text-sm font-medium text-muted-foreground">{CATEGORIES[cat].name}</h4>
                  <span className="truncate text-xs text-muted-foreground/70">{CATEGORIES[cat].description}</span>
                </div>
                <StaggerList className="divide-y rounded-xl border bg-card">
                  {inCategory.map((d) => (
                    <StaggerItem key={d.key} className="px-4 py-3">
                      <DimensionRow d={d} score={evaluation.scores[d.key]} remark={evaluation.remarks?.[d.key]} />
                    </StaggerItem>
                  ))}
                </StaggerList>
              </div>
            );
          })}
          {custom.length > 0 && (
            <div>
              <div className="mb-2 flex items-baseline gap-2">
                <h4 className="text-sm font-medium text-muted-foreground">This campaign’s own</h4>
                <span className="truncate text-xs text-muted-foreground/70">Dimensions added for this opening</span>
              </div>
              <StaggerList className="divide-y rounded-xl border bg-card">
                {custom.map((d) => (
                  <StaggerItem key={d.key} className="px-4 py-3">
                    <DimensionRow d={d} score={evaluation.scores[d.key]} remark={evaluation.remarks?.[d.key]} />
                  </StaggerItem>
                ))}
              </StaggerList>
            </div>
          )}
        </div>
      </section>

      <section>
        <SectionTitle description="Where in the sessions each judgement comes from. Prompts themselves aren't shown.">Evidence</SectionTitle>
        {evaluation.evidence.length === 0 ? (
          <p className="text-sm text-muted-foreground">No evidence was recorded.</p>
        ) : (
          <StaggerList className="divide-y rounded-xl border bg-card">
            {evaluation.evidence.map((e, i) => (
              <StaggerItem key={i} className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:items-baseline sm:gap-3">
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums sm:w-36">{where(e.transcript, e.turn)}</span>
                <span className="text-sm">
                  <span className="font-medium">{evidenceName(e.dimension, dims)}:</span> {e.why}
                </span>
              </StaggerItem>
            ))}
          </StaggerList>
        )}
      </section>

      <section>
        <SectionTitle description="Questions to ask in the next interview, based on these sessions.">Follow-up questions</SectionTitle>
        <ol className="space-y-2">
          {evaluation.followUpQuestions.map((q, i) => (
            <li key={i} className="flex gap-3 text-sm">
              <span className="w-4 shrink-0 text-right text-muted-foreground tabular-nums">{i + 1}.</span>
              <span>{q}</span>
            </li>
          ))}
        </ol>
      </section>

      <p className="text-xs text-muted-foreground">
        Written {formatDateTime(report.generatedAt)}
      </p>

      <ReportChat inviteId={inviteId} />
    </div>
  );
}

function Check({ name, tone, value, note }: { name: string; tone: Tone; value: string; note: string }) {
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">{name}</span>
        <StatusBadge tone={tone}>{value}</StatusBadge>
      </div>
      {note && <p className="text-sm leading-relaxed text-foreground/90">{note}</p>}
    </div>
  );
}

// The rubric has anchors at 1, 3 and 5; a 2 or a 4 partly meets the level above.
function anchorText(anchors: Dimension['anchors'], score: number) {
  if (score === 1 || score === 3 || score === 5) return anchors[score];
  const above = Math.min(5, score + 1) as 3 | 5;
  return `Partly: ${anchors[above]}`;
}

// The remark (what the candidate did) comes first; then the rubric text it was scored with (the anchor for the
// score, or what it measures) as the reference: the report's snapshot when it has the text (newer reports, which
// may hold an account's edited built-in or a campaign's own dimension), else the built-in text from src/lib/rubric.ts.
// An older report's own dimension has no rubric text.
function DimensionRow({ d, score, remark }: { d: ScoredDimension; score?: number; remark?: string }) {
  const reduce = useReducedMotion();
  const has = typeof score === 'number';
  const anchors = d.anchors !== undefined ? d.anchors : d.builtin?.anchors;
  const measures = d.measures ?? d.builtin?.measures;
  const reference = has && anchors ? anchorText(anchors, Math.round(score)) : measures;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">{d.name}</span>
        <span className="text-sm tabular-nums" aria-label={has ? `${score} out of 5` : 'Not scored'}>
          {has ? (
            <>
              <span className="font-semibold">{score}</span>
              <span className="text-xs text-muted-foreground">/5</span>
            </>
          ) : (
            <span className="text-muted-foreground">-</span>
          )}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <motion.div
          className="h-full rounded-full transition-colors duration-700"
          style={{ backgroundColor: scoreColor(score ?? 0) }}
          initial={reduce ? false : { width: 0 }}
          animate={{ width: `${((score ?? 0) / 5) * 100}%` }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
        />
      </div>
      {remark && <p className="pt-1 text-sm leading-relaxed text-foreground/90">{remark}</p>}
      {reference && <p className="text-xs leading-relaxed text-muted-foreground">{reference}</p>}
    </div>
  );
}

function evidenceName(id: string, dims: ScoredDimension[]) {
  const check = COMPUTED_CHECKS.find((c) => c.id === id);
  return check?.name ?? dims.find((d) => d.key === id)?.name ?? dimension(id)?.name ?? 'Other';
}
