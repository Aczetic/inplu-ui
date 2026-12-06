'use client';

// A number card: label and icon on top, the count (counting up when it changes) and an optional line under it.
// Used by the Overview's KPI row and a campaign's Monitor row. Place it inside a StaggerList (./motion), which
// fades the cards in one after another.
import { cn } from 'cn';
import { Skeleton } from '@/components/ui/skeleton';
import { CountUp, HoverLift, StaggerItem } from './motion';

type KpiCardProps = {
  label: string;
  value: number;
  sub?: string;
  icon: React.ReactNode;
  loading?: boolean;
  tone?: 'red'; // the icon turns red while the value is above 0 (the label still says what it counts)
};

export function KpiCard({ label, value, sub, icon, loading = false, tone }: KpiCardProps) {
  return (
    <StaggerItem as="div">
      <HoverLift className="h-full rounded-xl border bg-card p-4 transition-shadow hover:shadow-sm">
        <div className="flex items-center justify-between gap-2 text-muted-foreground">
          <span className="truncate text-xs font-medium">{label}</span>
          <span className={cn('shrink-0 [&_svg]:size-4.5', tone === 'red' && value > 0 && 'text-danger')}>{icon}</span>
        </div>
        {loading ? (
          <>
            <Skeleton className="mt-3 h-7 w-12" />
            {sub !== undefined && <Skeleton className="mt-2 h-3 w-24" />}
          </>
        ) : (
          <>
            <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">
              <CountUp value={value} />
            </div>
            {sub && <p className="mt-1 text-xs text-pretty text-muted-foreground tabular-nums">{sub}</p>}
          </>
        )}
      </HoverLift>
    </StaggerItem>
  );
}
