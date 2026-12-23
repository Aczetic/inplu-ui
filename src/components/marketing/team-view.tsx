'use client';

// "Your team's view" on the landing page: a dashboard window with three tabs that move on by themselves while
// in view (paused under the mouse or keyboard focus, stopped for good once one is picked; arrow keys, Home and
// End move between tabs). Each tab plays a short scene, which waits until the window is first seen:
// - Pipeline: a candidate's stage fills to "Report ready", their score comes in, then they're moved forward.
// - Invites: a CSV is dropped in, its rows appear in the preview, and the invites are sent.
// - Activity: events arrive at the top, each with who did it and when.
// Names are made up; the scores match the same people elsewhere on the page (demo-report.ts).
import { AnimatePresence, motion, useInView } from 'motion/react';
import { Check, FileSpreadsheet } from 'lucide-react';
import { useId, useRef } from 'react';
import { ALEX_REPORT, DEMO_OVERALL, HERO_PROFILES } from '@/components/marketing/demo-report';
import { appear, useAutoAdvance, useEntries, usePhase } from '@/components/marketing/scene-kit';
import { WINDOW_LOOK } from '@/components/marketing/window-look';
import { overallScore } from '@/lib/rubric';
import { StatusBadge } from '@/components/marketing/status-badge';
import { scoreColor } from '@/lib/score-color';
import { cn } from '@/lib/utils';

const TAB_MS = 6500;
const TABS = [
  { label: 'Pipeline', Scene: PipelineScene },
  { label: 'Invites', Scene: InvitesScene },
  { label: 'Activity', Scene: ActivityScene },
];

export function TeamView() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.25 });
  const { index, nonce, running, pick, rootProps } = useAutoAdvance(TABS.length, TAB_MS, inView);
  // Each entry remounts the scene, so it replays instead of having finished unseen.
  const [entries, enter] = useEntries();
  const key = `${index}-${entries}-${nonce}`;
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const { Scene } = TABS[index];

  // The ARIA tabs keys: Left and Right move to the previous or next tab (wrapping), Home and End to the first
  // or last. Moving selects the tab, as clicking does.
  function onKeyDown(e: React.KeyboardEvent) {
    const last = TABS.length - 1;
    const next = { ArrowLeft: index === 0 ? last : index - 1, ArrowRight: index === last ? 0 : index + 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    pick(next);
    tabs.current[next]?.focus();
  }

  return (
    <motion.div
      ref={ref}
      onViewportEnter={enter}
      viewport={{ amount: 0.25 }}
      {...rootProps}
      className={cn(WINDOW_LOOK, 'overflow-hidden bg-background')}
    >
      <div className="flex h-9 items-center border-b px-4 text-xs text-muted-foreground">inplu.site · Acme hiring</div>
      <div role="tablist" aria-label="Example dashboard" onKeyDown={onKeyDown} className="flex gap-1 border-b px-2 sm:px-4">
        {TABS.map((tab, i) => {
          const active = i === index;
          return (
            <button
              key={tab.label}
              ref={(el) => void (tabs.current[i] = el)}
              id={`${id}-tab-${i}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`${id}-panel`}
              tabIndex={active ? 0 : -1}
              onClick={() => pick(i)}
              className={cn(
                'relative rounded-md px-3 py-2.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background pointer-coarse:h-11',
                active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {tab.label}
              {active && <span aria-hidden className="absolute inset-x-3 bottom-0 h-0.5 bg-border" />}
              {/* Fills over the tab's time, then the next tab takes over. Full at once when it isn't moving on. */}
              {active && (
                <motion.span
                  key={`${key}-${running}`}
                  aria-hidden
                  className="absolute inset-x-3 bottom-0 h-0.5 origin-left bg-foreground"
                  initial={{ scaleX: running ? 0 : 1 }}
                  animate={{ scaleX: 1 }}
                  transition={running ? { duration: TAB_MS / 1000, ease: 'linear' } : { duration: 0 }}
                />
              )}
            </button>
          );
        })}
      </div>
      {/* Sized to the tallest tab with its padding (measured: Activity, 374 px at 320; Invites, 362 px at 375 and
          354 px from 390; Pipeline and Invites, 351 px from sm). Pipeline, the first tab, is 330 px on phones. */}
      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-tab-${index}`}
        tabIndex={0}
        className="relative h-[374px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset min-[360px]:h-[362px] min-[390px]:h-[354px] sm:h-[352px]"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={key}
            className="absolute inset-0 p-4 sm:p-5"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <Scene idle={entries === 0} />
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

// ---- Pipeline ----

const STAGES = ['Invited', 'Opened plugin', 'Accepted terms', 'Shared sessions', 'Submitted', 'Report ready'];

type Row = { name: string; role: string; stage: number; score?: number; forward?: boolean };

// Jordan has the example report's scores, Priya her hero-card scores, and Alex the How it works report's.
const PRIYA = HERO_PROFILES.find((p) => p.name === 'Priya Nair');
const PRIYA_OVERALL = (PRIYA && overallScore(PRIYA.scores)) ?? 0;

const ROWS: Row[] = [
  { name: 'Alex Morgan', role: ALEX_REPORT.role, stage: 4 },
  { name: 'Priya Nair', role: 'Product Manager', stage: 6, score: PRIYA_OVERALL },
  { name: 'Jordan Reyes', role: 'Data Analyst', stage: 6, score: DEMO_OVERALL, forward: true },
  { name: 'Sam Lee', role: 'Product Designer', stage: 3 },
  { name: 'Maya Chen', role: 'Financial Analyst', stage: 1 },
];

type SceneProps = { idle: boolean };

function PipelineScene({ idle }: SceneProps) {
  // Alex submits → report ready → score shows → moved forward
  const phase = usePhase([700, 1400, 2100, 3000], idle);
  const rows = ROWS.map((r, i) =>
    i === 0 ? { ...r, stage: phase >= 2 ? 6 : phase >= 1 ? 5 : 4, score: phase >= 3 ? ALEX_REPORT.overall : undefined, forward: phase >= 4 } : r,
  );
  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_7rem_2.5rem] gap-3 px-3 pb-2 text-xs text-muted-foreground sm:grid-cols-[minmax(0,1fr)_minmax(9rem,16rem)_3rem_8.5rem]">
        <span>Candidate</span>
        <span>Stage</span>
        <span className="text-right">Score</span>
        <span className="hidden sm:block">Decision</span>
      </div>
      <ul className="divide-y rounded-lg border">
        {rows.map((r, i) => (
          <li
            key={r.name}
            className={cn(
              'grid grid-cols-[minmax(0,1fr)_7rem_2.5rem] items-center gap-x-3 gap-y-2 px-3 py-2 transition-colors sm:py-2.5 duration-500 sm:grid-cols-[minmax(0,1fr)_minmax(9rem,16rem)_3rem_8.5rem]',
              i === 0 && phase >= 1 && phase < 4 && 'bg-muted/50',
            )}
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{r.name}</span>
              <span className="hidden truncate text-xs text-muted-foreground sm:block">{r.role}</span>
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs">{STAGES[r.stage - 1]}</span>
              <span aria-hidden className="mt-1 flex gap-0.5">
                {STAGES.map((s, n) => (
                  <span key={s} className={cn('h-1 flex-1 rounded-full transition-colors duration-500', n < r.stage ? 'bg-success' : 'bg-muted')} />
                ))}
              </span>
            </span>
            <span className="text-right text-sm font-medium tabular-nums">
              <AnimatePresence initial={false}>
                {r.score != null ? (
                  <motion.span key="s" {...appear} style={{ color: scoreColor(r.score) }}>
                    {r.score.toFixed(1)}
                  </motion.span>
                ) : (
                  <span className="text-muted-foreground">–</span>
                )}
              </AnimatePresence>
            </span>
            <span className={cn('col-span-3 sm:col-span-1', !r.forward && 'max-sm:hidden')}>
              {r.forward && (
                <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 20 }} className="inline-block">
                  <StatusBadge tone="success">Moving forward</StatusBadge>
                </motion.span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---- Invites ----

const PEOPLE = [
  ['Ravi Shah', 'ravi@example.com'],
  ['Emma Brooks', 'emma.b@example.com'],
  ['Kenji Ito', 'kenji@example.com'],
  ['Lucía Gómez', 'lucia.g@example.com'],
];

function InvitesScene({ idle }: SceneProps) {
  // file dropped → rows one by one → send pressed → sent
  const phase = usePhase([500, 1100, 1400, 1700, 2000, 2800, 3100], idle);
  const shown = Math.max(0, Math.min(PEOPLE.length, phase - 1));
  return (
    // The drop zone is as tall as the preview beside it from sm, and a short strip on phones; the send row sits
    // right under the preview.
    <div className="grid gap-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] sm:gap-4">
      <div className="flex flex-col">
        <p className="text-xs text-muted-foreground">Paste addresses or drop a CSV</p>
        <div className="mt-2 grid flex-1 place-items-center rounded-lg border border-dashed p-3 max-sm:min-h-14">
          <AnimatePresence>
            {phase >= 1 ? (
              <motion.span
                key="file"
                className="flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm shadow-sm"
                initial={{ opacity: 0, y: -28, scale: 1.05 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 22 }}
              >
                <FileSpreadsheet aria-hidden className="size-4" strokeWidth={1.6} />
                candidates.csv
              </motion.span>
            ) : (
              <span className="text-xs text-muted-foreground">Drop a file here</span>
            )}
          </AnimatePresence>
        </div>
      </div>
      <div className="flex min-h-0 flex-col">
        <p className="text-xs text-muted-foreground">Preview · {ALEX_REPORT.role}</p>
        {/* Room for all four rows from the start, so the send row doesn't move as they arrive. */}
        <ul className="mt-2 min-h-[146px] space-y-1.5 sm:min-h-[178px]">
          {PEOPLE.slice(0, shown).map(([name, email]) => (
            <motion.li key={email} {...appear} className="flex items-baseline justify-between gap-3 rounded-md border px-3 py-1.5 sm:py-2">
              <span className="truncate text-sm">{name}</span>
              <span className="truncate text-xs text-muted-foreground">{email}</span>
            </motion.li>
          ))}
        </ul>
        <div className="flex items-center justify-between gap-3 pt-3">
          <span className="min-w-0 text-xs">
            {phase >= 7 && (
              <motion.span {...appear} className="flex items-center gap-2">
                <Check aria-hidden className="size-3.5 shrink-0 text-success" />4 invites sent
              </motion.span>
            )}
          </span>
          <motion.span
            className={cn('inline-flex h-8 shrink-0 items-center rounded-md px-3 text-xs font-medium transition-colors', shown ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground')}
            animate={phase === 6 ? { scale: [1, 0.94, 1] } : {}}
            transition={{ duration: 0.25 }}
          >
            {shown === 0 ? 'Send invites' : `Send ${shown} ${shown === 1 ? 'invite' : 'invites'}`}
          </motion.span>
        </div>
      </div>
    </div>
  );
}

// ---- Activity ----

// Dana Park and Tom Reid are on the hiring panel; the others are candidates from the Pipeline tab.
const EVENTS = [
  { who: 'MC', text: 'Maya Chen applied through the careers-page link', when: '9:02' },
  { who: 'DP', text: 'Dana Park added Tom Reid to the panel as Editor', when: '9:15' },
  { who: 'AM', text: 'Alex Morgan shared 3 sessions', when: '9:41' },
  { who: 'AM', text: 'Report ready for Alex Morgan', when: '9:44' },
  { who: 'TR', text: 'Tom Reid moved Alex Morgan forward', when: '10:08' },
];

function ActivityScene({ idle }: SceneProps) {
  const phase = usePhase(EVENTS.map((_, i) => 300 + i * 650), idle);
  // Newest at the top, like the dashboard's activity feed.
  const shown = EVENTS.slice(0, phase).reverse();
  return (
    <ul className="space-y-2">
      <AnimatePresence initial={false}>
        {shown.map((e) => (
          <motion.li
            key={e.text}
            layout
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center gap-3 rounded-lg border px-3 py-1.5 sm:py-2"
          >
            <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium">
              {e.who}
            </span>
            <span className="min-w-0 flex-1 text-sm text-pretty sm:truncate">{e.text}</span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{e.when}</span>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
