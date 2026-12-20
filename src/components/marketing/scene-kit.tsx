'use client';

// The small pieces the landing page's animated product scenes are built from: timed phases, typed text,
// a window frame, and chat bubbles with typing dots. Every scene shows its final state with reduced motion,
// and replays when its parent remounts it (a new `key`).
import { motion } from 'motion/react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';

const REDUCE = '(prefers-reduced-motion: reduce)';

// True when the visitor asks for less motion. False while the page hydrates, as on the server, so a scene
// first renders the same markup the server sent, then jumps to its final state. (motion's own
// useReducedMotion reads the setting in the very first render, which made the markup differ.)
export function useReduceMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(REDUCE);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}

// The scene's phase: 0 at the start, then 1, 2, … at each time in `at` (milliseconds after it appears).
// With reduced motion the last phase shows straight away.
export function usePhase(at: number[]) {
  const reduce = useReduceMotion();
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const timers = at.map((ms, i) => setTimeout(() => setPhase(i + 1), ms));
    return () => timers.forEach(clearTimeout);
    // `at` is a constant per scene
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce]);
  return reduce ? at.length : phase;
}

// `text` typed out one character at a time once `start` is true; all of it at once with reduced motion.
export function useTyped(text: string, start: boolean) {
  const reduce = useReduceMotion();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!start || reduce) return;
    const timer = setInterval(() => setCount((n) => (n >= text.length ? n : n + 1)), 35);
    return () => clearInterval(timer);
  }, [start, reduce, text]);
  return reduce ? text : text.slice(0, count);
}

// A window frame for the scenes: a title bar and a body.
export function Frame({ title, children, className }: { title: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('w-full max-w-md overflow-hidden rounded-xl border bg-background shadow-[0_24px_48px_-28px_rgb(0_0_0/0.35)]', className)}>
      <div className="flex h-9 items-center border-b px-4 text-xs text-muted-foreground">{title}</div>
      <div className="p-4 sm:p-5">{children}</div>
    </div>
  );
}

// A line or row fading up into place.
export const appear = { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3 } };

// A chat message that grows out of its corner, like a message arriving.
export function Bubble({ side, who, children }: { side: 'left' | 'right'; who: string; children: React.ReactNode }) {
  return (
    <motion.div
      layout
      className={cn(
        'max-w-[88%] px-4 py-3',
        side === 'left' ? 'origin-top-left rounded-2xl rounded-tl-sm bg-muted' : 'ml-auto origin-top-right rounded-2xl rounded-tr-sm border',
      )}
      initial={{ opacity: 0, scale: 0.85, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
    >
      <p className="text-xs text-muted-foreground">{who}</p>
      <p className="mt-1 text-sm text-pretty">{children}</p>
    </motion.div>
  );
}

// Three dots pulsing in turn, shown while someone "types".
export function Typing({ side }: { side: 'left' | 'right' }) {
  return (
    <motion.div
      layout
      className={cn('flex w-fit items-center gap-1 rounded-2xl px-4 py-3.5', side === 'left' ? 'rounded-tl-sm bg-muted' : 'ml-auto rounded-tr-sm border')}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.12 } }}
      aria-hidden
    >
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-1.5 rounded-full bg-muted-foreground"
          animate={{ opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 1, repeat: Infinity, delay: i * 0.18 }}
        />
      ))}
    </motion.div>
  );
}

// Tabs or chips that move on by themselves every `ms` while `running`; picking one restarts its timer.
export function useAutoAdvance(count: number, ms: number, running: boolean) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % count), ms);
    return () => clearTimeout(timer);
  }, [running, index, count, ms]);
  return [index, setIndex] as const;
}
