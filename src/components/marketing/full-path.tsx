'use client';

// "The full path" on the landing page: the five hiring steps as cards on a track. When it scrolls into view
// the cards come in, the team drags one into the place it wants (each team sets its own order), then the
// track fills step by step as a candidate moves through. Desktop: a row of five with the track above;
// phones and tablets: a list of compact cards with the track down the left. It waits until it is first seen,
// replays each time it comes back into view, and shows the final order, all done, with reduced motion. On the
// list, the lift and the drag also wait for the card that moves to be on screen (see FullPath).
import { AnimatePresence, motion, useInView } from 'motion/react';
import { Bot, Check, FileText, GripVertical, Handshake, type LucideIcon, Plug, Users } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useEntries, usePhase } from '@/components/marketing/scene-kit';
import { cn } from '@/lib/utils';

type Step = { id: string; icon: LucideIcon; title: string; body: string };

const STEPS: Record<string, Step> = {
  plugin: { id: 'plugin', icon: Plug, title: 'Plugin assessment', body: 'Real work with AI, scored on your rubric, with evidence and security checks.' },
  resume: { id: 'resume', icon: FileText, title: 'Resume and portfolio', body: 'Inplu reviews their resume and portfolio alongside the sessions they shared.' },
  live: { id: 'live', icon: Users, title: 'Live working round', body: 'Your interviewer works with them on what the analysis found.' },
  ai: { id: 'ai', icon: Bot, title: 'AI interview', body: 'Questions about their own sessions. The answers go into the report.' },
  decision: { id: 'decision', icon: Handshake, title: 'Decision and onboarding', body: 'Move them forward, and their hiring record carries into onboarding.' },
};

// The team moves the live round ahead of the AI interview.
const START = ['plugin', 'resume', 'ai', 'live', 'decision'];
const FINAL = ['plugin', 'resume', 'live', 'ai', 'decision'];
const MOVED = 'live';

// cards in, then lift → move → put down → then one step done every 450 ms (LATER is counted from the lift's start)
const CARDS_IN = 200;
const LIFT = 1500;
const LATER = [0, 600, 1200, ...START.map((_, i) => 1700 + i * 450)];
// On the list, when the moved card reaches the screen after the cards are in, the lift starts this soon after.
const LIFT_WHEN_SEEN = 600;

const DESKTOP = '(min-width: 1024px)';

// True on desktop widths (the row layout). The server render assumes the list.
function useDesktop() {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(DESKTOP);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
}

export function FullPath() {
  // Each entry remounts the scene, so it replays instead of having finished unseen.
  const [entries, enter] = useEntries();
  const ref = useRef<HTMLDivElement>(null);
  const desktop = useDesktop();
  // Below lg the list is taller than a phone's window: the cards come in with the list, but the lift and the
  // drag wait until an invisible marker over the moved card's old and new places (cards 3 and 4 before the
  // move) is mostly on screen, so they happen in view. The marker sits outside the scene, which remounts on
  // each entry.
  const marker = useRef<HTMLDivElement>(null);
  const markerSeen = useInView(marker, { amount: 0.8 });
  const [markerBox, setMarkerBox] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const items = el.querySelectorAll<HTMLElement>('ol > li');
      const [from, to] = [items[2], items[3]];
      if (from && to) setMarkerBox({ top: from.offsetTop, height: to.offsetTop + to.offsetHeight - from.offsetTop });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <motion.div ref={ref} className="relative" onViewportEnter={enter} viewport={{ amount: 0.25 }}>
      <div ref={marker} aria-hidden className="pointer-events-none absolute inset-x-0 lg:hidden" style={markerBox ?? { top: 0, height: 0 }} />
      <PathScene key={entries} idle={entries === 0} liftReady={desktop || markerSeen} />
    </motion.div>
  );
}

function PathScene({ idle, liftReady }: { idle: boolean; liftReady: boolean }) {
  // Once the moved card has been seen the lift can go, even if it has scrolled on since.
  const [ready, setReady] = useState(liftReady);
  const [readyAtStart] = useState(liftReady);
  if (liftReady && !ready) setReady(true);
  const cardsIn = usePhase([CARDS_IN], idle);
  const lead = readyAtStart ? LIFT : LIFT_WHEN_SEEN;
  const rest = usePhase(
    LATER.map((ms) => ms + lead),
    idle || !ready,
  );
  const phase = cardsIn + rest;
  const lifted = phase === 2 || phase === 3;
  const order = phase >= 3 ? FINAL : START;
  const done = Math.max(0, phase - 4); // steps finished so far

  return (
    <div className="relative">
      {/* Desktop track: one numbered stop per column, joined by a line that fills as steps finish. */}
      <div aria-hidden className="relative mb-4 hidden grid-cols-5 gap-3 lg:grid">
        <span className="absolute top-1/2 right-[10%] left-[10%] h-px -translate-y-1/2 bg-border" />
        <motion.span
          className="absolute top-1/2 left-[10%] h-px w-[80%] origin-left -translate-y-1/2 bg-foreground"
          animate={{ scaleX: Math.max(0, done - 1) / (START.length - 1) }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        />
        {START.map((_, i) => (
          <span key={i} className="relative flex justify-center">
            <Stop n={i + 1} done={done > i} />
          </span>
        ))}
      </div>

      <div className="pl-10 lg:pl-0">
        <ol className="grid gap-3 lg:grid-cols-5">
          {order.map((id, i) => {
            const step = STEPS[id];
            const Icon = step.icon;
            const isLifted = id === MOVED && lifted;
            const last = i === order.length - 1;
            return (
              <motion.li
                key={id}
                layout
                className={cn('relative', isLifted && 'z-10')}
                transition={{ layout: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } }}
              >
                {/* Phone track, down the left: this step's stop, and a line from its bottom to the next stop's top
                    (stops sit 16 px down each item, level with the card's icon; items are 12 px apart), filled once
                    the next step is done, as on the desktop track. Outside the card, so lifting the card doesn't
                    move them off the rail. The <ol> already numbers the steps for screen readers. */}
                <span aria-hidden className="lg:hidden">
                  {!last && (
                    <span className="absolute top-12 -left-[25px] h-[calc(100%-1.25rem)] w-px bg-border">
                      <motion.span
                        className="absolute inset-0 origin-top bg-foreground"
                        initial={false}
                        animate={{ scaleY: done > i + 1 ? 1 : 0 }}
                        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </span>
                  )}
                  <span className="absolute top-4 -left-10">
                    <Stop n={i + 1} done={done > i} />
                  </span>
                </span>
                {/* Below lg a compact card: the icon, title and "Your order" chip on one line, the text under the title.
                    From lg the icon sits above the title, which has two lines' room below xl, where some titles
                    wrap, so every card's text starts at the same height. */}
                <motion.div
                  className={cn(
                    'grid h-full grid-cols-[auto_minmax(0,1fr)_auto] content-start items-center gap-x-3 rounded-2xl border bg-card p-4 transition-shadow duration-300 lg:grid-cols-[auto_minmax(0,1fr)] lg:px-4 lg:py-5',
                    isLifted && 'shadow-[0_24px_48px_-20px_rgb(0_0_0/0.35)]',
                  )}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: phase >= 1 ? 1 : 0, y: phase >= 1 ? 0 : 16, scale: isLifted ? 1.04 : 1, rotate: isLifted ? -1.5 : 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: phase === 1 ? i * 0.08 : 0 }}
                >
                  <span className="grid size-8 place-items-center rounded-lg border bg-background lg:size-10">
                    <AnimatePresence mode="wait" initial={false}>
                      {done > i ? (
                        <motion.span key="done" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}>
                          <Check aria-hidden className="size-5 text-success" />
                        </motion.span>
                      ) : (
                        <motion.span key="icon" exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.12 } }}>
                          <Icon aria-hidden className="size-5" strokeWidth={1.6} />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                  <h3 className="text-[15px] font-semibold tracking-tight text-balance lg:order-3 lg:col-span-2 lg:mt-4 lg:max-xl:min-h-[2lh]">
                    {step.title}
                  </h3>
                  <span className="flex h-5 justify-end lg:order-2">
                    <AnimatePresence>
                      {isLifted && (
                        <motion.span
                          className="flex items-center gap-1 rounded-full bg-foreground px-2 py-0.5 text-xs font-medium whitespace-nowrap text-background"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                        >
                          <GripVertical aria-hidden className="size-3" />
                          Your order
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                  <p className="col-start-2 col-end-4 mt-1 text-sm text-pretty text-muted-foreground lg:order-4 lg:col-span-2 lg:col-start-1">{step.body}</p>
                </motion.div>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function Stop({ n, done }: { n: number; done: boolean }) {
  return (
    <span
      className={cn(
        'relative grid size-8 place-items-center rounded-full border text-xs font-medium tabular-nums transition-colors duration-300',
        done ? 'border-foreground bg-foreground text-background' : 'bg-background text-muted-foreground',
      )}
    >
      {n}
    </span>
  );
}
