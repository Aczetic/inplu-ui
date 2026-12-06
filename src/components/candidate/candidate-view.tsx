'use client';

// One candidate: header, then tabs (Report, Security, Sessions) beside the timeline and invite details.
// Data is loaded in the browser and refreshed every 15 seconds, so a report in progress or new
// activity shows up without a reload.
import { startTransition, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowLeft, UserX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/dashboard/page-header';
import { displayName } from '@/components/dashboard/status';
import { invalidate } from '@/components/dashboard/use-data';
import { canEditInvite } from '@/lib/account';
import { api } from '@/lib/api';
import { inviteStage } from '@/lib/stage';
import { CandidateHeader } from './candidate-header';
import { ReportTab } from './report-tab';
import { SecurityTab } from './security-tab';
import { SessionsTab } from './sessions-tab';
import { InviteDetails, Timeline } from './side-panels';
import type { CandidateData } from './shared';

const REFRESH_MS = 15_000;
const TABS = ['report', 'security', 'sessions'] as const;
type Tab = (typeof TABS)[number];

type State = { kind: 'loading' } | { kind: 'missing' } | { kind: 'error' } | { kind: 'ready'; data: CandidateData };

async function load(id: string): Promise<State> {
  const [invite, events, report] = await Promise.all([api.getInvite(id), api.listInviteEvents(id), api.getReport(id)]);
  if (!invite) return { kind: 'missing' };
  // Campaigns aren't in the backend yet; if the campaign can't be loaded, show the page without it.
  const campaign = invite.campaignId ? await api.getCampaign(invite.campaignId).catch(() => null) : null;
  return { kind: 'ready', data: { invite, events, report, campaign } };
}

export function CandidateView({ id }: { id: string }) {
  const [state, setState] = useState<State>({ kind: 'loading' });

  const refresh = useCallback(() => {
    load(id)
      .then((next) => startTransition(() => setState(next)))
      .catch(() => startTransition(() => setState((prev) => (prev.kind === 'ready' ? prev : { kind: 'error' }))));
  }, [id]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  // After an action here: reload this page and tell the rest of the dashboard.
  const onChanged = useCallback(() => {
    refresh();
    invalidate();
  }, [refresh]);

  if (state.kind === 'loading') return <CandidateSkeleton />;
  if (state.kind === 'missing' || state.kind === 'error') {
    return (
      <EmptyState icon={<UserX />} title={state.kind === 'missing' ? 'No candidate with this id' : "This candidate couldn't be loaded"} className="py-24">
        <p>{state.kind === 'missing' ? 'The link may be old, or the invite was removed.' : 'Check your connection and try again.'}</p>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link href="/dashboard/candidates">
            <ArrowLeft aria-hidden />
            Back to candidates
          </Link>
        </Button>
      </EmptyState>
    );
  }

  return <Loaded data={state.data} onChanged={onChanged} />;
}

function Loaded({ data, onChanged }: { data: CandidateData; onChanged: () => void }) {
  const { invite, events, report, campaign } = data;
  const stage = inviteStage(invite);
  const name = displayName(invite);
  const done = report?.status === 'done' ? report.report : null;
  const findingCount = done ? done.findings.length + done.pathFlags.length : null;

  const [tab, setTab] = useState<Tab>(() => {
    const hash = typeof window === 'undefined' ? '' : window.location.hash.slice(1);
    return (TABS as readonly string[]).includes(hash) ? (hash as Tab) : 'report';
  });
  function changeTab(value: string) {
    setTab(value as Tab);
    history.replaceState(null, '', value === 'report' ? window.location.pathname : `#${value}`);
  }

  return (
    <div className="space-y-8">
      <CandidateHeader data={data} stage={stage} name={name} onChanged={onChanged} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <Tabs value={tab} onValueChange={changeTab} className="min-w-0 gap-4">
          <TabsList variant="line" className="w-full justify-start border-b pb-[5px]">
            <TabsTrigger value="report" className="flex-none px-2">
              Report
            </TabsTrigger>
            <TabsTrigger value="security" className="flex-none px-2">
              Security
              {findingCount != null && findingCount > 0 && <Count n={findingCount} />}
            </TabsTrigger>
            <TabsTrigger value="sessions" className="flex-none px-2">
              Sessions
              {invite.sessions.length > 0 && <Count n={invite.sessions.length} />}
            </TabsTrigger>
          </TabsList>
          {TABS.map((t) => (
            <TabsContent key={t} value={t}>
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: 'easeOut' }}>
                {t === 'report' && <ReportTab
                    report={report}
                    stage={stage}
                    inviteId={invite.id}
                    dimensions={campaign?.dimensions}
                    canRetry={canEditInvite(invite.campaignId, campaign ? [campaign] : [])}
                    onChanged={onChanged}
                  />}
                {t === 'security' && <SecurityTab report={done} sessions={invite.sessions} />}
                {t === 'sessions' && <SessionsTab sessions={invite.sessions} report={done} />}
              </motion.div>
            </TabsContent>
          ))}
        </Tabs>

        <aside className="space-y-4">
          <Timeline events={events} />
          <InviteDetails invite={invite} stage={stage} />
        </aside>
      </div>
    </div>
  );
}

function Count({ n }: { n: number }) {
  return <span className="rounded-full bg-muted px-1.5 text-[11px] leading-4 text-muted-foreground tabular-nums">{n}</span>;
}

export function CandidateSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading candidate">
      <div className="space-y-3">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
        <Skeleton className="mt-4 h-1.5 w-full" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-56 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
