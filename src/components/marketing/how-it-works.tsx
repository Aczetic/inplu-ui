'use client';

// "How it works" on the landing page: four steps on the left, and a stage on the right that plays a short
// scene for the active step, built from real-looking product UI (no images).
// - Desktop: the stage stays centred in the window while the steps scroll past it, and how far the page is
//   through that stretch picks the step (stepAtScroll). Each scene plays for at least MIN_SCENE_MS before the
//   next replaces it. Clicking a step scrolls to its part of the stretch.
// - Phones: the stage sits above the list and the active step moves on by itself (paused while hovered or
//   off screen); tapping a step jumps to it.
// With reduced motion nothing advances on its own and each scene shows its final state.
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { Check, MousePointer2 } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ALEX_REPORT } from '@/components/marketing/demo-report';
import { appear, Frame, usePhase, useTyped } from '@/components/marketing/scene-kit';
import { WINDOW_LOOK } from '@/components/marketing/window-look';
import { ScoreBar } from '@/components/marketing/score-bar';
import { scrollToY, slowScrollWhileCentred } from '@/components/marketing/smooth-scroll';
import { StatusBadge } from '@/components/marketing/status-badge';
import { dimension } from '@/lib/rubric';
import { scoreColor } from '@/lib/score-color';
import { cn } from '@/lib/utils';

const STEP_MS = 6000;
// A scene plays for at least this long before the next one replaces it. Scrolling quickly past several
// steps jumps straight to the one you stop on instead of rushing through the ones in between.
const MIN_SCENE_MS = 900;
// Desktop: scrolling is this much of normal speed while the steps span the middle of the window, so each
// step gets a little more time on screen. It returns to normal once the steps' bottom passes the middle.
const SLOW_SCROLL = 0.3;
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

const STEPS = [
  {
    title: 'Candidates apply from your careers page',
    body: 'Add our link or button to any opening on your careers page. Candidates who click it land on a page in your company’s name, enter their name and email and receive a personal invite code.',
    Scene: ApplyScene,
  },
  {
    title: 'They share real work',
    body: 'The candidate installs one plugin for their AI agent and chooses which past sessions to share. Nothing leaves their machine unless they pick it, and secrets are removed before anything is stored.',
    Scene: ShareScene,
  },
  {
    title: 'You get a report',
    body: 'Each candidate is scored on the rubric you chose for the opening, with evidence from their sessions and two checks on how they handle secrets and project boundaries.',
    Scene: ReportScene,
  },
  {
    title: 'Plan the next round',
    body: 'Every report comes with questions drawn from the candidate’s own work and what your company builds. Turn them into a live working round, or an AI interview that adds the candidate’s answers to the\u00a0report.',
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
  const stage = useRef<HTMLDivElement>(null);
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

  // Desktop: the step follows the scroll position (see stretch()), checked once a frame while scrolling.
  useEffect(() => {
    if (!desktop) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const s = stretch();
      if (!s) return;
      const progress = (s.stickyTop - s.top) / s.travel;
      setTarget(Math.min(STEPS.length - 1, Math.max(0, Math.floor(progress * STEPS.length))));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [desktop]);

  // The slow zone follows the steps block (`ref`): from its top reaching the middle to its bottom leaving it.
  useEffect(() => {
    if (!desktop || !ref.current) return;
    return slowScrollWhileCentred(ref.current, SLOW_SCROLL);
  }, [desktop]);

  // Desktop: the stretch where the stage is stuck in the window while the steps scroll past. It starts with the
  // steps' top level with the stage's top and ends with their bottom level with the stage's bottom; each step
  // has a quarter of it. `top` is where the steps block is now, `stickyTop` where the stage sticks.
  function stretch() {
    if (!ref.current || !stage.current) return null;
    const box = ref.current.getBoundingClientRect();
    const stickyTop = parseFloat(getComputedStyle(stage.current).top);
    const travel = box.height - stage.current.offsetHeight;
    return travel > 0 ? { top: box.top, stickyTop, travel } : null;
  }

  function entered() {
    setReplay((n) => n + 1);
  }

  function choose(i: number) {
    setTarget(i);
    const s = desktop && stretch();
    // To the middle of step i's part of the stretch.
    if (s) scrollToY(window.scrollY + s.top - s.stickyTop + ((i + 0.5) / STEPS.length) * s.travel);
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
      {/* From lg the gaps and padding are generous: the steps' height less the stage's is the stretch that picks
          the step, and this gives each step about 140 px of scrolling. */}
      <ol className="order-2 space-y-1 lg:order-1 lg:space-y-16">
        {STEPS.map((step, i) => {
          const isActive = i === active;
          return (
            <li key={step.title} className="relative">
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
                className="w-full rounded-r-xl py-4 pr-4 pl-6 text-left lg:py-6 transition-colors outline-none hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <span className={cn('text-sm transition-colors', isActive ? 'text-foreground' : 'text-muted-foreground')}>Step {i + 1}</span>
                <span className={cn('mt-1 block text-lg font-semibold tracking-tight text-balance transition-colors', !isActive && 'text-muted-foreground')}>
                  {step.title}
                </span>
                {/* The same colour whether active or not: the rail and the title mark the active step, so every
                    step stays readable. */}
                <span className="mt-2 block text-[15px] leading-relaxed text-pretty text-muted-foreground">{step.body}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="order-1 lg:order-2">
        {/* As tall as the tallest scene (step 4's finished window) plus the padding, at each width. Measured: 546 px
            at 320, 490 at 360, 454 at 375, 434 at 390, 418 at 430 and 386 px from sm, where the window reaches its
            full width. lg:sticky keeps the stage centred in the window while the steps scroll past. */}
        <div
          ref={stage}
          className={cn(
            WINDOW_LOOK,
            'relative h-[586px] overflow-hidden bg-card min-[360px]:h-[530px] min-[375px]:h-[494px] min-[390px]:h-[474px] min-[430px]:h-[458px] sm:h-[450px] lg:sticky lg:top-[calc(50vh-225px)]',
          )}
        >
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
                {/* On narrow phones the button wraps under the role, so the role is never cut off. */}
                <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">Senior Backend Engineer</span>
                    <span className="block text-xs whitespace-nowrap text-muted-foreground">Remote · Payments</span>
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
              <p className="mt-1 text-sm font-semibold text-balance">Share how you work with coding agents</p>
              <p className="mt-1 text-xs text-balance text-muted-foreground">A few of your past sessions. You choose which.</p>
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

// Step 3: a report scored on the opening's own rubric (5 dimensions chosen by the client). The scores live
// in demo-report.ts, so the team view's pipeline shows Alex with the same overall.
const REPORT_DIMENSIONS = ALEX_REPORT.dimensions;
const REPORT_SCORES = ALEX_REPORT.scores;
const REPORT_OVERALL = ALEX_REPORT.overall;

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

// Step 4: questions drawn from the candidate's work and the client's product, then the two rounds built
// from them switch on: a live working round, then an AI interview.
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
  const phase = usePhase([250, 900, 1800, 2400]);
  return (
    <Frame title="Next round · Alex Morgan">
      {/* Each question's slot holds the question's own height from the start (an invisible copy), so the window
          doesn't grow as they arrive. */}
      <ul className="space-y-2">
        {QUESTIONS.map((q, i) => (
          <li key={q.text} className={cn('grid rounded-lg border', phase <= i && 'border-dashed')}>
            <div aria-hidden className="invisible col-start-1 row-start-1 px-3 py-2.5">
              <p className="text-sm text-pretty">{q.text}</p>
              <p className="mt-1 text-xs">{q.source}</p>
            </div>
            {phase > i && (
              <motion.div {...appear} className="col-start-1 row-start-1 px-3 py-2.5">
                <p className="text-sm text-pretty">{q.text}</p>
                <p className="mt-1 text-xs text-muted-foreground">{q.source}</p>
              </motion.div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-3 space-y-2">
        <Toggle title="Live working round" detail="Built from session 3, with your interviewer" on={phase >= 3} />
        <Toggle title="AI interview" detail="Answers are added to this report" on={phase >= 4} />
      </div>
    </Frame>
  );
}

function Toggle({ title, detail, on }: { title: string; detail: string; on: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5">
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{detail}</span>
      </span>
      <span aria-hidden className={cn('flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-300', on ? 'bg-foreground' : 'bg-muted')}>
        <motion.span className="size-4 rounded-full bg-background shadow-sm" animate={{ x: on ? 16 : 0 }} transition={{ duration: 0.25 }} />
      </span>
    </div>
  );
}
