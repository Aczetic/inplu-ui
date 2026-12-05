'use client';

// Small pieces shared by the candidate page's sections.
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { timeAgo } from '@/lib/wording';
import type { ActivityEvent, Campaign, InviteDetail, ReportRow } from '@/lib/types';

export type CandidateData = {
  invite: InviteDetail;
  events: ActivityEvent[];
  report: ReportRow | null;
  campaign: Campaign | null; // the invite's campaign, if it has one
};

// "Session 2 · turn 14"
export const where = (transcript: number, turn: number) => `Session ${transcript} · turn ${turn}`;

// Every button on the page presses in a little; CSS only, and off for reduced motion.
export const PRESS = 'active:scale-[0.97] motion-reduce:active:scale-100';

const fullDate = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// "5 min ago", with the full date and time on hover or focus.
export function TimeAgo({ iso, className }: { iso: string | null; className?: string }) {
  if (!iso) return <span className={className}>never</span>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <time dateTime={iso} tabIndex={0} className={className} style={{ cursor: 'default' }}>
          {timeAgo(iso)}
        </time>
      </TooltipTrigger>
      <TooltipContent>{fullDate(iso)}</TooltipContent>
    </Tooltip>
  );
}

export function SectionTitle({ children, description, action }: { children: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h3 className="text-sm font-medium">{children}</h3>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
