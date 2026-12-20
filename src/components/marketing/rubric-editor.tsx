'use client';

// "Fit the rubric to the role" on the landing page: role chips above a rubric window. For each role the
// window plays the same edit: one dimension's weight goes up, one that doesn't fit is dropped, and the
// team's own dimension is typed in. The chips move on by themselves while in view (paused under the mouse
// or keyboard focus, stopped for good once one is picked). Dimension names, descriptions and default
// weights come from src/lib/rubric.ts.
import { AnimatePresence, motion, useInView } from 'motion/react';
import { Check } from 'lucide-react';
import { useRef } from 'react';
import { appear, Frame, useAutoAdvance, useEntries, usePhase, useTyped } from '@/components/marketing/scene-kit';
import { dimension, type DimensionId } from '@/lib/rubric';
import { cn } from '@/lib/utils';

const ROLE_MS = 7000;

type RoleEdit = {
  role: string;
  opening: string;
  dimensions: DimensionId[];
  raise: { id: DimensionId; to: number };
  drop: DimensionId;
  own: { name: string; measures: string };
};

// Made up, but each edit is one a team hiring for that role would plausibly make. Each raise goes above the
// dimension's default weight.
const ROLES: RoleEdit[] = [
  {
    role: 'Engineering',
    opening: 'Backend Engineer',
    dimensions: ['rootCauseReasoning', 'verification', 'codebaseNavigation', 'tradeOffs'],
    raise: { id: 'verification', to: 2 },
    drop: 'tradeOffs',
    own: { name: 'Tests before the fix', measures: 'Writes a failing test before changing the code.' },
  },
  {
    role: 'Product',
    opening: 'Product Manager',
    dimensions: ['problemFraming', 'contextAndConstraints', 'codebaseNavigation', 'tradeOffs'],
    raise: { id: 'problemFraming', to: 2 },
    drop: 'codebaseNavigation',
    own: { name: 'User needs into specs', measures: 'Turns what users ask for into a clear brief.' },
  },
  {
    role: 'Design',
    opening: 'Product Designer',
    dimensions: ['problemFraming', 'criticalReview', 'codebaseNavigation', 'understanding'],
    raise: { id: 'criticalReview', to: 2 },
    drop: 'codebaseNavigation',
    own: { name: 'Design system fit', measures: 'Keeps the agent to the team’s components and tokens.' },
  },
  {
    role: 'Finance',
    opening: 'Financial Analyst',
    dimensions: ['verification', 'criticalReview', 'codebaseNavigation', 'contextAndConstraints'],
    raise: { id: 'verification', to: 2 },
    drop: 'codebaseNavigation',
    own: { name: 'Numbers against the source', measures: 'Checks every figure the agent gives against the data.' },
  },
  {
    role: 'Data',
    opening: 'Data Analyst',
    dimensions: ['rootCauseReasoning', 'verification', 'scopeControl', 'problemFraming'],
    raise: { id: 'rootCauseReasoning', to: 2 },
    drop: 'scopeControl',
    own: { name: 'Questions the data', measures: 'Looks for gaps and odd values before trusting a result.' },
  },
  {
    role: 'Operations',
    opening: 'Operations Lead',
    dimensions: ['problemFraming', 'scopeControl', 'codebaseNavigation', 'direction'],
    raise: { id: 'scopeControl', to: 1.5 },
    drop: 'codebaseNavigation',
    own: { name: 'Follows the runbook', measures: 'Works to the written process, and updates it when it changes.' },
  },
];

export function RubricEditor() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.25 });
  const { index, nonce, running, pick, rootProps } = useAutoAdvance(ROLES.length, ROLE_MS, inView);
  // Each entry remounts the scene, so the edit replays instead of having finished unseen.
  const [entries, enter] = useEntries();
  const key = `${index}-${entries}-${nonce}`;

  return (
    <motion.div ref={ref} onViewportEnter={enter} viewport={{ amount: 0.25 }} {...rootProps}>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Example roles">
        {ROLES.map((r, i) => {
          const active = i === index;
          return (
            <button
              key={r.role}
              type="button"
              onClick={() => pick(i)}
              aria-pressed={active}
              className={cn(
                'relative overflow-hidden rounded-full border px-3.5 py-1.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                active ? 'border-foreground bg-foreground text-background' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {r.role}
              {/* How long until the next role: a thin line that fills along the bottom of the active chip. */}
              {active && running && (
                <motion.span
                  key={key}
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-background/60"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: ROLE_MS / 1000, ease: 'linear' }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* As tall as the tallest state (measured: 423 px on phones with two-line descriptions, 345 px from sm). */}
      <div className="relative mt-5 h-[428px] sm:h-[348px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={key}
            className="absolute inset-0"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <RoleScene edit={ROLES[index]} idle={entries === 0} />
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function RoleScene({ edit, idle }: { edit: RoleEdit; idle: boolean }) {
  // weight goes up → the drop is marked → it collapses → the team's own dimension types in → saved
  const phase = usePhase([700, 1700, 2400, 2800, 4600], idle);
  const name = useTyped(edit.own.name, phase >= 4);
  const rows = edit.dimensions.filter((id) => id !== edit.drop || phase < 3);

  return (
    <Frame title={`Rubric · ${edit.opening}`} className="max-w-none">
      <ul className="space-y-1.5">
        <AnimatePresence initial={false}>
          {rows.map((id) => {
            const d = dimension(id);
            const dropping = id === edit.drop && phase >= 2;
            const raised = id === edit.raise.id && phase >= 1;
            return (
              <motion.li
                key={id}
                layout
                className={cn('flex items-center gap-3 rounded-md border px-3 py-2 transition-opacity duration-300', dropping && 'opacity-45')}
                exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, marginTop: 0, transition: { duration: 0.35 } }}
              >
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-sm font-medium', dropping && 'line-through')}>{d?.name}</span>
                  <span className="line-clamp-2 text-xs text-muted-foreground sm:line-clamp-1">{d?.measures}</span>
                </span>
                {dropping ? (
                  <span className="shrink-0 text-xs text-muted-foreground">Dropped</span>
                ) : (
                  <WeightPill weight={raised ? edit.raise.to : (d?.weight ?? 1)} pulse={raised} />
                )}
              </motion.li>
            );
          })}
          {phase >= 4 && (
            <motion.li key="own" layout {...appear} className="flex items-center gap-3 rounded-md border border-dashed px-3 py-2">
              <span className="min-w-0 flex-1">
                {/* On phones the badge sits on its own line under the name. */}
                <span className="flex flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:gap-2">
                  <span className="max-w-full truncate text-sm font-medium">
                    {name}
                    {name.length < edit.own.name.length && <span className="ml-0.5 inline-block h-3.5 w-px animate-pulse bg-foreground align-middle" />}
                  </span>
                  <span className="shrink-0 rounded-[4px] bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">Your dimension</span>
                </span>
                <span className="line-clamp-2 text-xs text-muted-foreground sm:line-clamp-1">{edit.own.measures}</span>
              </span>
              <WeightPill weight={1} />
            </motion.li>
          )}
        </AnimatePresence>
      </ul>
      <div className="mt-3 h-5 text-xs">
        {phase >= 5 && (
          <motion.p {...appear} className="flex items-center gap-2">
            <Check aria-hidden className="size-3.5 text-success" />
            Saved. Reports already written stay as they were.
          </motion.p>
        )}
      </div>
    </Frame>
  );
}

function WeightPill({ weight, pulse = false }: { weight: number; pulse?: boolean }) {
  return (
    <motion.span
      className={cn('shrink-0 rounded-full border px-2 py-0.5 text-[11px] tabular-nums transition-colors', pulse && 'border-foreground')}
      animate={pulse ? { scale: [1, 1.15, 1] } : {}}
      transition={{ duration: 0.35 }}
    >
      Weight {weight}
    </motion.span>
  );
}
