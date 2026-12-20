'use client';

// A 1–5 score as a thin bar coloured by the score (red low, green high).
// It grows in from the left when first seen, or straight away with `immediate` (for content that is
// already on screen when the page loads, like the hero), and animates whenever the score changes.
import { motion, useInView } from 'motion/react';
import { useRef } from 'react';
import { useReduceMotion } from '@/components/marketing/scene-kit';
import { scoreColor } from '@/lib/score-color';
import { cn } from '@/lib/utils';

type ScoreBarProps = {
  label: string;
  score: number;
  delay?: number;
  immediate?: boolean;
  className?: string;
};

export function ScoreBar({ label, score, delay = 0, immediate = false, className }: ScoreBarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.3 });
  const reduce = useReduceMotion();
  const show = immediate || seen || reduce;

  return (
    <div ref={ref} className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5', className)}>
      <span className="truncate text-[13px]">{label}</span>
      <span className="text-xs font-medium text-muted-foreground tabular-nums">{score.toFixed(1)}</span>
      <div
        className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={5}
        aria-valuenow={score}
      >
        <motion.div
          className="h-full rounded-full transition-colors duration-700"
          style={{ backgroundColor: scoreColor(score) }}
          initial={reduce ? false : { width: 0 }}
          animate={{ width: show ? `${(score / 5) * 100}%` : 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay }}
        />
      </div>
    </div>
  );
}
