'use client';

import { AlertTriangle, ArrowRight, CircleCheck, FileText, Hourglass, Mail, UserPlus } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useMemo } from 'react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { inviteStage, isFlagged, plural, STAGE_FILTERS, type Stage, type StageKey } from '@/lib/stage';
import type { FeedEvent, InviteRow } from '@/lib/types';
import { describeEvent, timeAgo } from '@/lib/wording';
import { CountUp, FadeIn, HoverLift, StaggerItem, StaggerList } from './motion';
import { EmptyState, PageHeader, Panel } from './page-header';
import { displayName, HygieneBadge, isStuck, IsolationBadge, Score, StatusBadge, TONE_DOT } from './status';
import { useInvites, useRecentEvents } from './use-data';

const IN_PROGRESS: StageKey[] = ['opened', 'accepted', 'shared', 'submitted', 'analysing'];
const WEEK = 7 * 86_400_000;

type Attention = { inv: InviteRow; tone: 'red' | 'amber'; label: string; reason: string };

function attentionFor(inv: InviteRow, stage: Stage): Attention | null {
  if (stage.key === 'failed') return { inv, tone: 'red', label: 'Failed', reason: 'The report failed. It can be retried from the candidate page.' };
  if (stage.key === 'analysing' && isStuck(inv))
    return { inv, tone: 'amber', label: 'Stuck', reason: `The report has not moved since ${timeAgo(inv.lastActivityAt)}. It can be restarted from the candidate page.` };
  if (isFlagged(inv)) {
    const reasons = [];
    if (inv.report?.secretHygiene === 'red') reasons.push('typed or sent a secret');
    if (inv.report?.isolation === 'violated') reasons.push('touched files outside the project');
    return { inv, tone: 'red', label: 'Flagged', reason: `Report ready. The candidate ${reasons.join(' and ')}.` };
  }
  return null;
}

export function Overview() {
  const { invites, loading, loadedAt } = useInvites();
  const { events, loading: eventsLoading } = useRecentEvents();

  const data = useMemo(() => {
    const now = loadedAt;
    const rows = invites.map((inv) => ({ inv, stage: inviteStage(inv) }));
    const count = (keys: StageKey[]) => rows.filter((r) => keys.includes(r.stage.key)).length;
    const ready = rows.filter((r) => r.stage.key === 'report');
    const scores = ready.map((r) => r.inv.report?.overall).filter((s): s is number => typeof s === 'number');
    const attention = rows.map((r) => attentionFor(r.inv, r.stage)).filter((a): a is Attention => a !== null);
    const latest = ready
      .map((r) => r.inv)
      .sort((a, b) => Date.parse(b.lastActivityAt ?? b.createdAt) - Date.parse(a.lastActivityAt ?? a.createdAt))
      .slice(0, 5);
    return {
      total: invites.length,
      newThisWeek: invites.filter((i) => now - Date.parse(i.createdAt) < WEEK).length,
      inProgress: count(IN_PROGRESS),
      analysing: count(['analysing']),
      notStarted: count(['invited']),
      ready: ready.length,
      readyThisWeek: ready.filter((r) => r.inv.completedAt && now - Date.parse(r.inv.completedAt) < WEEK).length,
      avgScore: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
      attention,
      failed: count(['failed']),
      flagged: rows.filter((r) => isFlagged(r.inv)).length,
      stuck: rows.filter((r) => r.stage.key === 'analysing' && isStuck(r.inv)).length,
      byStage: STAGE_FILTERS.map((f) => ({ ...f, n: count([f.key]) })),
      latest,
    };
  }, [invites, loadedAt]);

  const empty = !loading && invites.length === 0;

  return (
    <FadeIn className="space-y-6">
      <PageHeader
        title="Overview"
        description="Where every candidate is, and what needs a look."
        actions={
          <Button asChild size="sm">
            <Link href="/dashboard/invites">
              <UserPlus />
              Invite candidates
            </Link>
          </Button>
        }
      />

      <StaggerList as="div" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi loading={loading} icon={<Mail />} label="Invited" value={data.total} sub={data.newThisWeek ? `+${data.newThisWeek} this week` : 'None this week'} />
        <Kpi
          loading={loading}
          icon={<Hourglass />}
          label="In progress"
          value={data.inProgress}
          sub={data.analysing ? `${data.analysing} being analysed` : `${data.notStarted} not started`}
        />
        <Kpi
          loading={loading}
          icon={<CircleCheck />}
          label="Reports ready"
          value={data.ready}
          sub={data.avgScore != null ? `Average score ${data.avgScore.toFixed(1)} across all campaigns` : 'No reports yet'}
        />
        <Kpi
          loading={loading}
          icon={<AlertTriangle />}
          label="Needs attention"
          value={data.attention.length}
          tone={data.attention.length ? 'red' : undefined}
          sub={data.attention.length ? [data.failed && `${data.failed} failed`, data.stuck && `${data.stuck} stuck`, data.flagged && `${data.flagged} flagged`].filter(Boolean).join(' · ') : 'All clear'}
        />
      </StaggerList>

      {empty ? (
        <Panel>
          <EmptyState icon={<UserPlus />} title="No candidates yet">
            <p>Invite candidates by email. Each one gets a code and a link to install the plugin and share their sessions.</p>
            <Button asChild size="sm" className="mt-4">
              <Link href="/dashboard/invites">Invite candidates</Link>
            </Button>
          </EmptyState>
        </Panel>
      ) : (
        <>
          <Pipeline loading={loading} total={data.total} byStage={data.byStage} />

          <div className="grid gap-6 lg:grid-cols-5">
            <div className="min-w-0 space-y-6 lg:col-span-3">
              <AttentionList loading={loading} items={data.attention} />
              <LatestReports loading={loading} rows={data.latest} />
            </div>
            <RecentActivity loading={eventsLoading} events={events.slice(0, 8)} className="lg:col-span-2" />
          </div>
        </>
      )}
    </FadeIn>
  );
}

/* ---------- KPI card ---------- */

function Kpi({ label, value, sub, icon, loading, tone }: { label: string; value: number; sub: string; icon: React.ReactNode; loading: boolean; tone?: 'red' }) {
  return (
    <StaggerItem as="div">
      <HoverLift className="h-full rounded-xl border bg-card p-4 transition-shadow hover:shadow-sm">
        <div className="flex items-center justify-between text-muted-foreground">
          <span className="text-xs font-medium">{label}</span>
          <span className={cn('[&_svg]:size-3.5', tone === 'red' && value > 0 && 'text-danger')}>{icon}</span>
        </div>
        {loading ? (
          <>
            <Skeleton className="mt-3 h-7 w-12" />
            <Skeleton className="mt-2 h-3 w-24" />
          </>
        ) : (
          <>
            <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">
              <CountUp value={value} />
            </div>
            <p className="mt-1 text-xs text-pretty text-muted-foreground tabular-nums">{sub}</p>
          </>
        )}
      </HoverLift>
    </StaggerItem>
  );
}

/* ---------- Pipeline ---------- */

const STAGE_FILL: Record<StageKey, string> = {
  invited: 'bg-foreground/15',
  opened: 'bg-foreground/30',
  accepted: 'bg-foreground/45',
  shared: 'bg-foreground/60',
  submitted: 'bg-foreground/75',
  analysing: TONE_DOT.blue,
  failed: TONE_DOT.red,
  report: TONE_DOT.green,
  expired: TONE_DOT.amber,
  revoked: 'bg-muted-foreground/25',
};

function Pipeline({ loading, total, byStage }: { loading: boolean; total: number; byStage: { key: StageKey; label: string; n: number }[] }) {
  const present = byStage.filter((s) => s.n > 0);
  return (
    <Panel title="Pipeline" action={<span className="text-xs text-muted-foreground tabular-nums">{loading ? '' : plural(total, 'candidate')}</span>} bodyClassName="p-4">
      {loading ? (
        <Skeleton className="h-3 w-full rounded-full" />
      ) : (
        <>
          <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={present.map((s) => `${s.label}: ${s.n}`).join(', ')}>
            {present.map((s, i) => (
              <motion.div
                key={s.key}
                className={cn('h-full first:rounded-l-full last:rounded-r-full', STAGE_FILL[s.key])}
                initial={{ width: 0 }}
                animate={{ width: `${(s.n / total) * 100}%` }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: 0.05 * i }}
                title={`${s.label}: ${s.n}`}
              />
            ))}
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-5">
            {byStage
              .filter((s) => s.n > 0 || !['failed', 'expired', 'revoked'].includes(s.key))
              .map((s) => (
                <li key={s.key}>
                  <Link
                    href={`/dashboard/candidates?stage=${s.key}`}
                    className="group flex items-center gap-2 rounded-md text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className={cn('size-2 shrink-0 rounded-sm', STAGE_FILL[s.key])} aria-hidden />
                    <span className="truncate text-muted-foreground group-hover:text-foreground">{s.label}</span>
                    <span className="ml-auto font-medium tabular-nums">{s.n}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

/* ---------- Needs attention ---------- */

function RowSkeletons({ n = 3 }: { n?: number }) {
  return (
    <div className="divide-y">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="size-2 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

function AttentionList({ loading, items }: { loading: boolean; items: Attention[] }) {
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          Needs your attention
          {!loading && items.length > 0 && <span className="rounded-full bg-danger/10 px-1.5 text-xs font-medium tabular-nums text-foreground/80">{items.length}</span>}
        </span>
      }
    >
      {loading ? (
        <RowSkeletons />
      ) : items.length === 0 ? (
        <EmptyState icon={<CircleCheck />} title="Nothing needs attention" className="py-8">
          Failed reports, stuck analyses and red flags show up here.
        </EmptyState>
      ) : (
        <StaggerList className="divide-y">
          {items.map((a) => (
            <StaggerItem key={a.inv.id}>
              <Link href={`/dashboard/candidates/${a.inv.id}`} className="group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/50">
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="truncate text-sm font-medium">{displayName(a.inv)}</span>
                    <span className="truncate text-xs text-muted-foreground">{a.inv.role}</span>
                  </span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{a.reason}</span>
                </span>
                <StatusBadge tone={a.tone} className="mt-0.5">
                  {a.label}
                </StatusBadge>
                <ArrowRight className="mt-1 hidden size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 sm:block" aria-hidden />
              </Link>
            </StaggerItem>
          ))}
        </StaggerList>
      )}
    </Panel>
  );
}

/* ---------- Latest reports ---------- */

function LatestReports({ loading, rows }: { loading: boolean; rows: InviteRow[] }) {
  return (
    <Panel
      title="Latest reports"
      action={
        <Link href="/dashboard/candidates?stage=report" className="text-xs text-muted-foreground hover:text-foreground">
          All reports
        </Link>
      }
    >
      {loading ? (
        <RowSkeletons />
      ) : rows.length === 0 ? (
        <EmptyState icon={<FileText />} title="No reports yet" className="py-8">
          A report appears here once a candidate submits their sessions and the analysis finishes.
        </EmptyState>
      ) : (
        <StaggerList className="divide-y">
          {rows.map((inv) => (
            <StaggerItem key={inv.id}>
              <Link href={`/dashboard/candidates/${inv.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors hover:bg-muted/50">
                <span className="min-w-0 flex-1 basis-40">
                  <span className="block truncate text-sm font-medium">{displayName(inv)}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {inv.role} · {timeAgo(inv.completedAt ?? inv.lastActivityAt)}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <HygieneBadge value={inv.report?.secretHygiene} />
                  <IsolationBadge value={inv.report?.isolation} />
                </span>
                <Score value={inv.report?.overall} className="w-12 justify-end text-base" />
              </Link>
            </StaggerItem>
          ))}
        </StaggerList>
      )}
    </Panel>
  );
}

/* ---------- Recent activity ---------- */

function RecentActivity({ loading, events, className }: { loading: boolean; events: FeedEvent[]; className?: string }) {
  return (
    <Panel
      className={cn('self-start', className)}
      title="Recent activity"
      action={
        <Link href="/dashboard/activity" className="text-xs text-muted-foreground hover:text-foreground">
          View all
        </Link>
      }
    >
      {loading ? (
        <RowSkeletons n={5} />
      ) : events.length === 0 ? (
        <EmptyState title="No activity yet" className="py-8">
          Invites, uploads and reports show up here as they happen.
        </EmptyState>
      ) : (
        <StaggerList className="relative px-4 py-2">
          {events.map((e) => {
            const words = describeEvent(e);
            return (
              <StaggerItem key={e.id} className="relative flex gap-3 py-2">
                <span className={cn('mt-1.5 size-1.5 shrink-0 rounded-full', words.problem ? 'bg-danger' : 'bg-muted-foreground/50')} aria-hidden />
                <div className="min-w-0 flex-1">
                  <Link href={`/dashboard/candidates/${e.invite.id}`} className="block truncate text-xs text-muted-foreground hover:text-foreground">
                    {e.invite.candidateEmail}
                  </Link>
                  <p className={cn('text-sm', words.problem && 'text-danger')}>
                    {words.problem && <span className="sr-only">Problem: </span>}
                    {words.text}
                  </p>
                  {words.meta && <p className="truncate text-xs text-muted-foreground">{words.meta}</p>}
                </div>
                <time dateTime={e.at} className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {timeAgo(e.at)}
                </time>
              </StaggerItem>
            );
          })}
        </StaggerList>
      )}
    </Panel>
  );
}

