'use client';

// A 1–5 score as a thin bar that grows in from the left the first time it is seen.
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

type ScoreBarProps = {
  label: string;
  score: number;
  delay?: number;
  className?: string;
};

export function ScoreBar({ label, score, delay = 0, className }: ScoreBarProps) {
  return (
    <div className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5', className)}>
      <span className="truncate text-[13px]">{label}</span>
      <span className="font-mono text-xs text-muted-foreground tabular-nums">{score.toFixed(1)}</span>
      <div
        className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={5}
        aria-valuenow={score}
      >
        <motion.div
          className="h-full origin-left rounded-full bg-foreground"
          style={{ width: `${(score / 5) * 100}%` }}
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay }}
        />
      </div>
    </div>
  );
}
