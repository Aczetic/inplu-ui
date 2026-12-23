'use client';

// The small pieces the landing page's animated product scenes are built from: timed phases, typed text,
// a window frame, and chat bubbles with typing dots. Every scene waits until it is first seen, shows its
// final state with reduced motion, and replays when its parent remounts it (a new `key`, see useEntries).
import { motion } from 'motion/react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';

const REDUCE = '(prefers-reduced-motion: reduce)';

// True when the visitor asks for less motion. False while the page hydrates, as on the server, so a scene
// first renders the same markup the server sent, then jumps to its final state. (motion's own
// useReducedMotion reads the setting in the very first render, which made the markup differ.)
// The store functions live out here so React doesn't re-subscribe on every render.
function subscribeReduce(onChange: () => void) {
  const mql = window.matchMedia(REDUCE);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}
const reduceNow = () => window.matchMedia(REDUCE).matches;
const reduceOnServer = () => false;

export function useReduceMotion() {
  return useSyncExternalStore(subscribeReduce, reduceNow, reduceOnServer);
}

// How many times a scene has scrolled into view, to use in its `key`: 0 until it is first seen, so nothing
// plays off screen, then one more on each entry so it replays. With reduced motion it stays at 0, so the
// scene shows its final state once and never remounts (or blinks) on entry. Pass `enter` to the wrapper's
// onViewportEnter.
export function useEntries() {
  const reduce = useReduceMotion();
  const [entries, setEntries] = useState(0);
  const enter = () => {
    if (!reduce) setEntries((n) => n + 1);
  };
  return [entries, enter] as const;
}

// The scene's phase: 0 at the start, then 1, 2, … at each time in `at` (milliseconds after it appears).
// While `idle` (not seen yet) it stays at 0. With reduced motion the last phase shows straight away.
export function usePhase(at: number[], idle = false) {
  const reduce = useReduceMotion();
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (reduce || idle) return;
    const timers = at.map((ms, i) => setTimeout(() => setPhase(i + 1), ms));
    return () => timers.forEach(clearTimeout);
    // `at` is a constant per scene
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, idle]);
  return reduce ? at.length : phase;
}

// `text` typed out one character at a time once `start` is true; all of it at once with reduced motion.
export function useTyped(text: string, start: boolean) {
  const reduce = useReduceMotion();
  const [count, setCount] = useState(0);
  const done = count >= text.length;
  useEffect(() => {
    // Stops once the whole text is typed.
    if (!start || reduce || done) return;
    const timer = setInterval(() => setCount((n) => Math.min(text.length, n + 1)), 35);
    return () => clearInterval(timer);
  }, [start, reduce, text, done]);
  return reduce ? text : text.slice(0, count);
}

// A window frame for the scenes: a title bar and a body. Nested in a stage it keeps the smaller corner; on its
// own (the rubric window) it takes WINDOW_LOOK (window-look.ts) through `className`.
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

// A chat message that grows out of its corner, like a message arriving. `still` shows it in place without
// the arrival (for a hidden copy that holds the chat's final height).
export function Bubble({ side, who, still = false, children }: { side: 'left' | 'right'; who: string; still?: boolean; children: React.ReactNode }) {
  return (
    <motion.div
      layout={!still}
      className={cn(
        'max-w-[88%] px-4 py-3',
        side === 'left' ? 'origin-top-left rounded-2xl rounded-tl-sm bg-muted' : 'ml-auto origin-top-right rounded-2xl rounded-tr-sm border',
      )}
      initial={still ? false : { opacity: 0, scale: 0.85, y: 8 }}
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

// Tabs or chips that move on by themselves every `ms` while `inView`. They pause while a mouse is over the
// block or keyboard focus is inside it, and stop for good once someone picks one (so nothing moves that the
// visitor can't stop: WCAG 2.2.2). Picking any item, even the active one, bumps `nonce` so its scene replays.
// Spread `rootProps` on the block's root element.
export function useAutoAdvance(count: number, ms: number, inView: boolean) {
  const reduce = useReduceMotion();
  const [index, setIndex] = useState(0);
  const [nonce, setNonce] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [picked, setPicked] = useState(false);
  const running = inView && !hovered && !focused && !picked && !reduce;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % count), ms);
    return () => clearTimeout(timer);
  }, [running, index, count, ms]);

  function pick(i: number) {
    setIndex(i);
    setNonce((n) => n + 1);
    setPicked(true);
  }

  const rootProps = {
    // Only a real mouse: a tap on a touch screen also sends pointerenter, but never a pointerleave.
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === 'mouse' && setHovered(true),
    onPointerLeave: (e: React.PointerEvent) => e.pointerType === 'mouse' && setHovered(false),
    // Keyboard focus only (a mouse click focuses a button too, but the click already stops it for good).
    onFocus: (e: React.FocusEvent) => setFocused(e.target.matches(':focus-visible')),
    // Moving focus from one item to another inside the block isn't leaving it.
    onBlur: (e: React.FocusEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
    },
  };

  return { index, nonce, running, pick, rootProps };
}
