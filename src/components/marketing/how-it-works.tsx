'use client';

// "How it works" on the landing page: four steps on the left, and a stage on the right that plays a short
// scene for the active step, built from real-looking product UI (no images).
// - Desktop: the stage stays centred in the window while the section scrolls by, and the step crossing the
//   middle of the window becomes active. The page then eases that step to the middle and holds the scroll
//   until its scene has played (a "brake"), so a quick scroll can't skip past a step unseen. Clicking a
//   step scrolls it to the middle the same way.
// - Phones: the stage sits above the list and the active step moves on by itself (paused while hovered or
//   off screen); tapping a step jumps to it.
// With reduced motion nothing advances on its own and each scene shows its final state.
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { Check, MousePointer2 } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ScoreBar } from '@/components/marketing/score-bar';
import { holdScroll, scrollToCenter, smoothScrollOn } from '@/components/marketing/smooth-scroll';
import { StatusBadge } from '@/components/marketing/status-badge';
import { dimension, overallScore, type DimensionId } from '@/lib/rubric';
import { scoreColor } from '@/lib/score-color';
import { cn } from '@/lib/utils';

const STEP_MS = 6000;
// A scene plays for at least this long before the next one replaces it. Scrolling quickly past several
// steps jumps straight to the one you stop on instead of rushing through the ones in between.
const MIN_SCENE_MS = 900;
const DESKTOP = '(min-width: 1024px)';

// True on desktop widths (the scroll-driven layout). The server render assumes phones.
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

// `ms` is how long the step's scene takes to play; the desktop brake holds the scroll for that long.
const STEPS = [
  {
    ms: 2900,
    title: 'Candidates apply from your careers page',
    body: 'Add our link or button to any opening on your careers page. Candidates who click it land on a page in your company’s name, enter their email and receive a personal invite code.',
    Scene: ApplyScene,
  },
  {
    ms: 2400,
    title: 'They share real work',
    body: 'The candidate installs one plugin for their coding agent and chooses which past sessions to share. Nothing leaves their machine unless they pick it, and secrets are removed before anything is stored.',
    Scene: ShareScene,
  },
  {
    ms: 2100,
    title: 'You get a report',
    body: 'Each candidate is scored on the rubric you chose for the opening, with evidence from their sessions and two checks on how they handle secrets and project boundaries.',
    Scene: ReportScene,
  },
  {
    ms: 2300,
    title: 'Plan the next round',
    body: 'Every report comes with interview questions drawn from the candidate’s own work, the key decisions they made with the agent, and what your company builds. Or have us run a first AI interview and add the answers to the report.',
    Scene: NextRoundScene,
  },
];

export function HowItWorksSteps() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.35 });
  const reduce = useReducedMotion();
  // `target` is the step asked for (by scrolling, the timer or a click); `active` is the one shown. Active
  // catches up with target once the current scene has had MIN_SCENE_MS.
  const [target, setTarget] = useState(0);
  const [active, setActive] = useState(0);
  const [direction, setDirection] = useState<'down' | 'up'>('down');
  const shownAt = useRef(0);
  const [hovered, setHovered] = useState(false);
  // Bumped each time the section scrolls into view, so the active scene replays instead of having
  // finished unseen while the reader was further up (or down) the page.
  const [replay, setReplay] = useState(0);
  const desktop = useDesktop();
  const steps = useRef<(HTMLLIElement | null)[]>([]);
  // The timer only runs on phones; on desktop, scrolling picks the step.
  const running = !desktop && inView && !hovered && !reduce;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setTarget((i) => (i + 1) % STEPS.length), STEP_MS);
    return () => clearTimeout(timer);
  }, [running, active]);

  useEffect(() => {
    if (target === active) return;
    const wait = Math.max(0, MIN_SCENE_MS - (Date.now() - shownAt.current));
    const timer = setTimeout(() => {
      // The rail fills the way the reader is moving: down the page, or back up. The phone timer wraps
      // from the last step to the first and still counts as moving on.
      setDirection(target > active || !desktop ? 'down' : 'up');
      setActive(target);
      shownAt.current = Date.now();
    }, wait);
    return () => clearTimeout(timer);
  }, [target, active, desktop]);

  // Desktop: a step becomes active when it crosses a line across the middle of the window.
  useEffect(() => {
    if (!desktop) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setTarget(Number((entry.target as HTMLElement).dataset.step));
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    steps.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [desktop]);

  // The brake: when a new step is shown on desktop, ease it to the middle and hold the scroll while its
  // scene plays. Skipped on first render, without smooth scrolling (reduced motion), and off screen.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const el = steps.current[active];
    if (!desktop || !inView || !el || !smoothScrollOn()) return;
    holdScroll(STEPS[active].ms);
    scrollToCenter(el);
    // Runs only when the shown step changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  function entered() {
    setReplay((n) => n + 1);
    const el = steps.current[active];
    if (desktop && el && smoothScrollOn()) {
      holdScroll(STEPS[active].ms);
      scrollToCenter(el);
    }
  }

  function choose(i: number) {
    setTarget(i);
    const el = steps.current[i];
    if (desktop && el) scrollToCenter(el);
  }

  const { Scene } = STEPS[active];

  return (
    <motion.div
      ref={ref}
      onViewportEnter={entered}
      viewport={{ amount: 0.35 }}
      className="mt-12 grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <ol className="order-2 space-y-1 lg:order-1 lg:space-y-4 lg:pt-32 lg:pb-[22vh]">
        {STEPS.map((step, i) => {
          const isActive = i === active;
          return (
            <li key={step.title} ref={(el) => void (steps.current[i] = el)} data-step={i} className="relative">
              {/* The rail: grey for every step. The active step's fills in the direction of travel: over the step's time on
                  phones, quickly on desktop (where scrolling, not time, moves the steps on). */}
              <span aria-hidden className="absolute top-0 bottom-0 left-0 w-0.5 rounded-full bg-border" />
              {isActive && (
                <motion.span
                  key={`${active}-${running}`}
                  aria-hidden
                  className={cn('absolute top-0 bottom-0 left-0 w-0.5 rounded-full bg-foreground', direction === 'down' ? 'origin-top' : 'origin-bottom')}
                  initial={{ scaleY: running || desktop ? 0 : 1 }}
                  animate={{ scaleY: 1 }}
                  transition={running ? { duration: STEP_MS / 1000, ease: 'linear' } : { duration: desktop ? 0.4 : 0, ease: [0.22, 1, 0.36, 1] }}
                />
              )}
              <button
                type="button"
                onClick={() => choose(i)}
                aria-current={isActive ? 'step' : undefined}
                className="w-full rounded-r-xl py-4 pr-4 pl-6 text-left transition-colors outline-none hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <span className={cn('text-sm transition-colors', isActive ? 'text-foreground' : 'text-muted-foreground')}>Step {i + 1}</span>
                <span className={cn('mt-1 block text-lg font-semibold tracking-tight transition-colors', !isActive && 'text-muted-foreground')}>
                  {step.title}
                </span>
                <span
                  className={cn(
                    'mt-2 block text-[15px] leading-relaxed text-pretty transition-colors',
                    isActive ? 'text-muted-foreground' : 'text-muted-foreground/60',
                  )}
                >
                  {step.body}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="order-1 lg:order-2">
        {/* lg:sticky keeps the stage centred in the window (430 px tall) while the steps scroll past. */}
        <div className="relative h-[500px] overflow-hidden rounded-2xl border bg-card sm:h-[430px] lg:sticky lg:top-[calc(50vh-215px)]">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] bg-[size:18px_18px] opacity-60"
          />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${active}-${replay}`}
              className="absolute inset-0 flex items-center justify-center p-5 sm:p-8"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <Scene />
            </motion.div>
          </AnimatePresence>
          <p className="sr-only" aria-live="polite">
            Step {active + 1} of {STEPS.length}: {STEPS[active].title}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

// The scene's phase: 0 at the start, then 1, 2, … at each time in `at` (milliseconds after it appears).
// With reduced motion the last phase shows straight away.
function usePhase(at: number[]) {
  const reduce = useReducedMotion();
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
function useTyped(text: string, start: boolean) {
  const reduce = useReducedMotion();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!start || reduce) return;
    const timer = setInterval(() => setCount((n) => (n >= text.length ? n : n + 1)), 35);
    return () => clearInterval(timer);
  }, [start, reduce, text]);
  return reduce ? text : text.slice(0, count);
}

// A window frame for the scenes: a title bar and a body.
function Frame({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('w-full max-w-md overflow-hidden rounded-xl border bg-background shadow-[0_24px_48px_-28px_rgb(0_0_0/0.35)]', className)}>
      <div className="flex h-9 items-center border-b px-4 text-xs text-muted-foreground">{title}</div>
      <div className="p-4 sm:p-5">{children}</div>
    </div>
  );
}

const appear = { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3 } };

// Step 1: the client's careers page → click "Apply" → our downloads page in the client's name → email → code sent.
const EMAIL = 'alex.morgan@example.com';

function ApplyScene() {
  const phase = usePhase([900, 1300, 2300, 2600]);
  const typed = useTyped(EMAIL, phase >= 2);
  return (
    <div className="relative w-full max-w-md">
      <AnimatePresence mode="wait" initial={false}>
        {phase < 2 ? (
          <motion.div key="careers" exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.3 }}>
            <Frame title="acme.com/careers">
              <p className="text-sm font-semibold">Open roles at Acme</p>
              <ul className="mt-3 divide-y rounded-lg border">
                <li className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">Senior Backend Engineer</span>
                    <span className="block text-xs text-muted-foreground">Remote · Payments</span>
                  </span>
                  <span className="relative shrink-0">
                    <motion.span
                      className="inline-flex h-7 items-center rounded-md bg-foreground px-3 text-xs font-medium text-background"
                      animate={phase === 1 ? { scale: [1, 0.94, 1] } : {}}
                      transition={{ duration: 0.25 }}
                    >
                      Apply with Inplu
                    </motion.span>
                    <motion.span
                      aria-hidden
                      className="absolute -right-2 -bottom-4"
                      initial={{ opacity: 0, x: 70, y: 60 }}
                      animate={{ opacity: 1, x: 0, y: 0 }}
                      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
                    >
                      <MousePointer2 className="size-5 fill-foreground text-background" />
                    </motion.span>
                  </span>
                </li>
                <li className="px-3 py-2.5 text-sm text-muted-foreground">Frontend Engineer</li>
                <li className="px-3 py-2.5 text-sm text-muted-foreground">Data Engineer</li>
              </ul>
            </Frame>
          </motion.div>
        ) : (
          <motion.div key="downloads" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }}>
            <Frame title="inplu.site/start · Acme">
              <p className="text-xs text-muted-foreground">Acme · Senior Backend Engineer</p>
              <p className="mt-1 text-sm font-semibold">Share how you work with coding agents</p>
              <p className="mt-1 text-xs text-muted-foreground">A few of your past sessions. You choose which.</p>
              <div className="mt-4 flex gap-2">
                <span className="flex h-8 min-w-0 flex-1 items-center rounded-md border px-2.5 text-xs">
                  <span className="truncate">{typed}</span>
                  {phase === 2 && <span className="ml-0.5 h-3.5 w-px animate-pulse bg-foreground" />}
                </span>
                <motion.span
                  className="inline-flex h-8 shrink-0 items-center rounded-md bg-foreground px-3 text-xs font-medium text-background"
                  animate={phase === 3 ? { scale: [1, 0.94, 1] } : {}}
                  transition={{ duration: 0.25 }}
                >
                  Send code
                </motion.span>
              </div>
              {phase >= 4 && (
                <motion.p {...appear} className="mt-3 flex items-center gap-2 text-xs">
                  <Check aria-hidden className="size-3.5 text-success" />
                  Invite code sent to {EMAIL}
                </motion.p>
              )}
            </Frame>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Step 2: the plugin lists past sessions; the candidate ticks the ones to share; they're cleaned and sent.
const SESSIONS = [
  { project: 'payments-api', when: '2 Dec · 41 prompts', pick: true },
  { project: 'dotfiles', when: '30 Nov · 6 prompts', pick: false },
  { project: 'rate-limiter', when: '27 Nov · 23 prompts', pick: true },
  { project: 'search-indexer', when: '21 Nov · 35 prompts', pick: true },
];

function ShareScene() {
  const phase = usePhase([450, 850, 1250, 1750, 2200]);
  const picked = [phase >= 1, false, phase >= 2, phase >= 3];
  return (
    <Frame title="Claude Code · /inplu:share">
      <p className="text-xs text-muted-foreground">Which sessions do you want to share?</p>
      <ul className="mt-3 space-y-1.5">
        {SESSIONS.map((s, i) => (
          <li key={s.project} className="flex items-center gap-3 rounded-md border px-3 py-2">
            <span
              aria-hidden
              className={cn(
                'grid size-4 shrink-0 place-items-center rounded-[4px] border transition-colors duration-200',
                picked[i] && 'border-foreground bg-foreground text-background',
              )}
            >
              {picked[i] && <Check className="size-3" />}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm">{s.project}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{s.when}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 h-10 space-y-1 text-xs">
        {phase >= 4 && (
          <motion.p {...appear} className="flex items-center gap-2">
            <Check aria-hidden className="size-3.5 text-success" />
            Secrets and personal details removed
          </motion.p>
        )}
        {phase >= 5 && (
          <motion.p {...appear} className="flex items-center gap-2">
            <Check aria-hidden className="size-3.5 text-success" />3 sessions shared. The dotfiles session stays on your machine.
          </motion.p>
        )}
      </div>
    </Frame>
  );
}

// Step 3: a report scored on the opening's own rubric (5 dimensions chosen by the client).
const REPORT_DIMENSIONS: DimensionId[] = ['rootCauseReasoning', 'criticalReview', 'verification', 'scopeControl', 'direction'];
const REPORT_SCORES: Partial<Record<DimensionId, number>> = {
  rootCauseReasoning: 5,
  criticalReview: 4.5,
  verification: 2,
  scopeControl: 3,
  direction: 4,
};
const REPORT_OVERALL = overallScore(REPORT_SCORES, REPORT_DIMENSIONS) ?? 0;

function ReportScene() {
  const phase = usePhase([1500, 2000]);
  return (
    <Frame title="Report · Senior Backend Engineer">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium">Alex Morgan</p>
          <p className="text-xs text-muted-foreground">3 sessions · 5 dimensions you chose</p>
        </div>
        <motion.p
          className="text-2xl font-semibold tracking-tight tabular-nums"
          style={{ color: scoreColor(REPORT_OVERALL) }}
          initial={{ opacity: 0 }}
          animate={{ opacity: phase >= 1 ? 1 : 0 }}
        >
          {REPORT_OVERALL.toFixed(1)}
        </motion.p>
      </div>
      <div className="mt-4 space-y-2.5">
        {REPORT_DIMENSIONS.map((id, i) => (
          <ScoreBar key={id} label={dimension(id)?.name ?? id} score={REPORT_SCORES[id] ?? 0} delay={0.15 + i * 0.12} immediate />
        ))}
      </div>
      <div className="mt-4 flex min-h-[26px] flex-wrap gap-2">
        {phase >= 2 && (
          <>
            <motion.span {...appear}>
              <StatusBadge tone="success">No secrets found</StatusBadge>
            </motion.span>
            <motion.span {...appear} transition={{ duration: 0.3, delay: 0.1 }}>
              <StatusBadge tone="success">Stayed in the project</StatusBadge>
            </motion.span>
          </>
        )}
      </div>
    </Frame>
  );
}

// Step 4: questions drawn from the candidate's work and the client's product, then the AI interview switch.
const QUESTIONS = [
  {
    text: 'In session 3 you rejected the agent’s fix and found the real cause. How did you know its explanation was wrong?',
    source: 'From a key decision in their work',
  },
  {
    text: 'Your team retries card payments at scale. How would you test the retry change from session 1 before release?',
    source: 'Matched to what your company builds',
  },
];

function NextRoundScene() {
  const phase = usePhase([250, 900, 1800]);
  return (
    <Frame title="Next round · Alex Morgan">
      <ul className="space-y-2">
        {QUESTIONS.map((q, i) =>
          phase > i ? (
            <motion.li key={q.text} {...appear} className="rounded-lg border px-3 py-2.5">
              <p className="text-sm text-pretty">{q.text}</p>
              <p className="mt-1 text-xs text-muted-foreground">{q.source}</p>
            </motion.li>
          ) : (
            <li key={q.text} className="h-[76px] rounded-lg border border-dashed" aria-hidden />
          ),
        )}
      </ul>
      <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5">
        <span>
          <span className="block text-sm font-medium">Run a first AI interview</span>
          <span className="block text-xs text-muted-foreground">Answers are added to this report</span>
        </span>
        <span
          aria-hidden
          className={cn('flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-300', phase >= 3 ? 'bg-foreground' : 'bg-muted')}
        >
          <motion.span className="size-4 rounded-full bg-background shadow-sm" animate={{ x: phase >= 3 ? 16 : 0 }} transition={{ duration: 0.25 }} />
        </span>
      </div>
    </Frame>
  );
}
