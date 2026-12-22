'use client';

// "The full path" on the landing page: the five hiring steps as cards on a track. When it scrolls into view
// the cards come in, the team drags one into the place it wants (each team sets its own order), then the
// track fills step by step as a candidate moves through. Desktop: a row of five with the track above;
// phones: a list with the track down the left. It waits until it is first seen, replays each time it comes
// back into view, and shows the final order, all done, with reduced motion.
import { AnimatePresence, motion } from 'motion/react';
import { Bot, Check, FileText, GripVertical, Handshake, type LucideIcon, Plug, Users } from 'lucide-react';
import { useEntries, usePhase } from '@/components/marketing/scene-kit';
import { cn } from '@/lib/utils';

type Step = { id: string; icon: LucideIcon; title: string; body: string };

const STEPS: Record<string, Step> = {
  plugin: { id: 'plugin', icon: Plug, title: 'Plugin assessment', body: 'Real work with AI, scored on your rubric, with evidence and security checks.' },
  resume: { id: 'resume', icon: FileText, title: 'Resume and portfolio', body: 'Inplu reviews their resume and portfolio alongside the sessions they shared.' },
  live: { id: 'live', icon: Users, title: 'Live working round', body: 'Your interviewer works with them in our sandbox, on what the analysis found.' },
  ai: { id: 'ai', icon: Bot, title: 'AI interview', body: 'Questions about their own sessions. The answers go into the report.' },
  decision: { id: 'decision', icon: Handshake, title: 'Decision and onboarding', body: 'Move them forward, and their hiring record carries into onboarding.' },
};

// The team moves the live round ahead of the AI interview.
const START = ['plugin', 'resume', 'ai', 'live', 'decision'];
const FINAL = ['plugin', 'resume', 'live', 'ai', 'decision'];
const MOVED = 'live';

// cards in → lift → move → put down → then one step done every 450 ms
const TIMES = [200, 1500, 2100, 2700, ...START.map((_, i) => 3200 + i * 450)];

export function FullPath() {
  // Each entry remounts the scene, so it replays instead of having finished unseen.
  const [entries, enter] = useEntries();
  return (
    <motion.div onViewportEnter={enter} viewport={{ amount: 0.25 }}>
      <PathScene key={entries} idle={entries === 0} />
    </motion.div>
  );
}

function PathScene({ idle }: { idle: boolean }) {
  const phase = usePhase(TIMES, idle);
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
                    (stops sit 20 px down each item; items are 12 px apart), filled once the next step is done, as on
                    the desktop track. Outside the card, so lifting the card doesn't move them off the rail. The <ol>
                    already numbers the steps for screen readers. */}
                <span aria-hidden className="lg:hidden">
                  {!last && (
                    <span className="absolute top-[52px] -left-[25px] h-[calc(100%-1.25rem)] w-px bg-border">
                      <motion.span
                        className="absolute inset-0 origin-top bg-foreground"
                        initial={false}
                        animate={{ scaleY: done > i + 1 ? 1 : 0 }}
                        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </span>
                  )}
                  <span className="absolute top-5 -left-10">
                    <Stop n={i + 1} done={done > i} />
                  </span>
                </span>
                <motion.div
                  className={cn(
                    'h-full rounded-2xl border bg-card p-5 transition-shadow duration-300',
                    isLifted && 'shadow-[0_24px_48px_-20px_rgb(0_0_0/0.35)]',
                  )}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: phase >= 1 ? 1 : 0, y: phase >= 1 ? 0 : 16, scale: isLifted ? 1.04 : 1, rotate: isLifted ? -1.5 : 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: phase === 1 ? i * 0.08 : 0 }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-10 place-items-center rounded-lg border bg-background">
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
                    <AnimatePresence>
                      {isLifted && (
                        <motion.span
                          className="flex items-center gap-1 rounded-full bg-foreground px-2 py-0.5 text-[11px] font-medium text-background"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                        >
                          <GripVertical aria-hidden className="size-3" />
                          Your order
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </div>
                  <h3 className="mt-4 text-[15px] font-semibold tracking-tight">{step.title}</h3>
                  <p className="mt-1 text-sm text-pretty text-muted-foreground">{step.body}</p>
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
