// A status pill for the product visuals. The text carries the meaning; colour only backs it up.
import { CircleCheck, CircleX, TriangleExclamationPoint } from 'lucide-react';
import { cn } from '@/lib/utils';

const TONES = {
  success: 'border-success/30 bg-success/10 text-success',
  warning: 'border-warning/40 bg-warning/10 text-warning',
  danger: 'border-danger/40 bg-danger/10 text-danger',
} as const;

export function StatusBadge({ tone, children, className }: { tone: keyof typeof TONES; children: React.ReactNode; className?: string }) {
  const Icon = tone === 'success' ? CircleCheck : tone === 'danger' ? CircleX : TriangleExclamationPoint;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium', TONES[tone], className)}>
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span className="text-foreground">{children}</span>
    </span>
  );
}
