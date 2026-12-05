// A status tag for the product visuals: a squared tag with a small coloured marker. The text carries the
// meaning; colour only backs it up. Same look as the dashboard's StatusBadge (components/dashboard/status.tsx).
import { cn } from '@/lib/utils';

const MARKER = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
} as const;

export function StatusBadge({ tone, children, className }: { tone: keyof typeof MARKER; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex h-[26px] items-center gap-2 rounded-[5px] border bg-background/60 px-2 text-xs font-medium', className)}>
      <span aria-hidden className={cn('size-2 shrink-0 rounded-[2px]', MARKER[tone])} />
      {children}
    </span>
  );
}
