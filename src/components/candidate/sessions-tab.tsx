'use client';

// The Sessions tab: what was shared, as counts. Prompt text is never shown.
import { Folder, Inbox, Repeat } from 'lucide-react';
import { StaggerItem, StaggerList } from '@/components/dashboard/motion';
import { EmptyState } from '@/components/dashboard/page-header';
import { plural } from '@/lib/stage';
import type { Report, SessionSummary } from '@/lib/types';
import { TimeAgo } from './shared';

export function SessionsTab({ sessions, report }: { sessions: SessionSummary[]; report: Report | null }) {
  if (sessions.length === 0) {
    return (
      <EmptyState icon={<Inbox />} title="No sessions shared yet" className="rounded-xl border border-dashed">
        Sessions appear here as the candidate shares them from Claude Code.
      </EmptyState>
    );
  }

  // Number sessions the way the report does (oldest work first); otherwise by when they arrived.
  const byId = new Map(report?.transcripts.map((t) => [t.sessionId, t]) ?? []);
  const rows = sessions
    .map((s) => ({ s, t: byId.get(s.sessionId) }))
    .sort((a, b) => (a.t && b.t ? a.t.index - b.t.index : a.s.receivedAt.localeCompare(b.s.receivedAt)));

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        {plural(sessions.length, 'session')} shared. Recruiters see counts and the analysis, never what the candidate typed.
      </p>
      <StaggerList className="space-y-3">
        {rows.map(({ s, t }, i) => {
          const tools = t ? Object.values(t.stats.toolCalls).reduce((n, v) => n + v, 0) : null;
          return (
            <StaggerItem key={s.sessionId} className="rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div className="min-w-0">
                  <p className="text-sm font-medium">Session {t?.index ?? i + 1}</p>
                  <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                    <Folder className="size-3.5 shrink-0" aria-hidden />
                    <span className="truncate font-mono" title={s.projectCwd}>
                      {s.projectCwd}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {s.uploadCount > 1 && (
                    <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5">
                      <Repeat className="size-3" aria-hidden />
                      Replaced {plural(s.uploadCount - 1, 'time')}
                    </span>
                  )}
                  <span>
                    Received <TimeAgo iso={s.receivedAt} />
                  </span>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
                <Stat label="Prompts" value={s.prompts} />
                <Stat label="Subagents" value={s.subagents} />
                <Stat label="Secrets removed" value={s.findings} />
                <Stat label="Files outside project" value={s.pathFlags} />
                {t && <Stat label="Length" value={`${t.stats.durationMin} min`} />}
                {tools != null && <Stat label="Tool calls" value={tools} />}
              </dl>
            </StaggerItem>
          );
        })}
      </StaggerList>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium tabular-nums">{value}</dd>
    </div>
  );
}
