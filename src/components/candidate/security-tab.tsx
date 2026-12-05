'use client';

// The Security tab: secrets the cleaning step removed, and files the agent touched outside the project.
import { FolderOpen, KeyRound, ShieldCheck } from 'lucide-react';
import { cn } from 'cn';
import { StaggerItem, StaggerList } from '@/components/dashboard/motion';
import { EmptyState } from '@/components/dashboard/page-header';
import { StatusBadge } from '@/components/dashboard/status';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { plural } from '@/lib/stage';
import type { Report, SessionSummary } from '@/lib/types';
import { LOCATIONS, ruleName, toolWords } from '@/lib/wording';
import { SectionTitle, where } from './shared';

export function SecurityTab({ report, sessions }: { report: Report | null; sessions: SessionSummary[] }) {
  // Before the report exists, the per-session counts are all there is.
  if (!report) {
    const findings = sessions.reduce((n, s) => n + s.findings, 0);
    const paths = sessions.reduce((n, s) => n + s.pathFlags, 0);
    return (
      <EmptyState icon={<ShieldCheck />} title="Details come with the report" className="rounded-xl border border-dashed">
        {sessions.length === 0
          ? 'Nothing has been shared yet. Secrets are removed from each session before it is stored.'
          : `So far: ${plural(findings, 'secret')} removed and ${plural(paths, 'file')} outside the project, across ${plural(sessions.length, 'shared session')}. Where each one was found is listed here once the report is ready.`}
      </EmptyState>
    );
  }

  return (
    <div className="space-y-8">
      <section>
        <SectionTitle description="Removed from the sessions before they were stored. Only a masked preview is kept.">
          Secrets found
        </SectionTitle>
        {report.findings.length === 0 ? (
          <EmptyState icon={<KeyRound />} title="No secrets found" className="rounded-xl border">
            Nothing that looked like a key, token or password was found in the shared sessions.
          </EmptyState>
        ) : (
          <StaggerList className="divide-y rounded-xl border bg-card">
            {report.findings.map((f, i) => {
              const loc = LOCATIONS[f.location];
              return (
                <StaggerItem key={i} className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">{ruleName(f.ruleId)}</span>
                      <StatusBadge tone={loc.serious ? 'red' : 'amber'}>{loc.serious ? 'Serious' : 'Warning'}</StatusBadge>
                    </div>
                    <p className={cn('text-sm', loc.serious ? 'text-danger' : 'text-warning')}>{loc.where}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">{where(f.transcript, f.turn)}</p>
                  </div>
                  <div className="space-y-1 sm:text-right">
                    <code className="inline-block max-w-full rounded-md border bg-muted/50 px-2 py-0.5 font-mono text-xs break-all">{f.preview}</code>
                    <p className="text-[11px] text-muted-foreground">The real value is never stored.</p>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerList>
        )}
      </section>

      <section>
        <SectionTitle description="Files and folders the agent read, changed or ran outside the interview project.">
          Files outside the project
        </SectionTitle>
        {report.pathFlags.length === 0 ? (
          <EmptyState icon={<FolderOpen />} title="Stayed in the project" className="rounded-xl border">
            The agent didn&apos;t touch anything outside the project folder.
          </EmptyState>
        ) : (
          <>
          {/* Phone: one stacked row per file */}
          <StaggerList className="divide-y rounded-xl border bg-card sm:hidden">
            {report.pathFlags.map((p, i) => (
              <StaggerItem key={i} className="space-y-1 px-4 py-3">
                <p className="text-sm">{toolWords(p.tool)}</p>
                <p className="font-mono text-xs break-all">{p.path}</p>
                <p className="text-xs text-muted-foreground tabular-nums">{where(p.transcript, p.turn)}</p>
              </StaggerItem>
            ))}
          </StaggerList>
          <div className="hidden rounded-xl border bg-card sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">What happened</TableHead>
                  <TableHead>Path</TableHead>
                  <TableHead className="pr-4 text-right">Where</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.pathFlags.map((p, i) => (
                  <TableRow key={i}>
                    <TableCell className="pl-4 whitespace-nowrap">{toolWords(p.tool)}</TableCell>
                    <TableCell className="min-w-48 font-mono text-xs break-all whitespace-normal">{p.path}</TableCell>
                    <TableCell className="pr-4 text-right whitespace-nowrap text-muted-foreground tabular-nums">{where(p.transcript, p.turn)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          </>
        )}
      </section>
    </div>
  );
}
