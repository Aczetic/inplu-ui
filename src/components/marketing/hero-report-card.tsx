'use client';

// Hero visual: an example candidate report that changes every few seconds, cycling through uneven,
// realistic candidates. Bars animate between profiles; the name and badges cross-fade in fixed slots so
// the card never changes height or re-flows. It pauses while the pointer or keyboard focus is on it, and
// stays on the first profile for people who ask for less motion.
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { HERO_PROFILES, type HeroProfile } from '@/components/marketing/demo-report';
import { WINDOW_LOOK } from '@/components/marketing/window-look';
import { ScoreBar } from '@/components/marketing/score-bar';
import { StatusBadge } from '@/components/marketing/status-badge';
import { COMPUTED_CHECKS, DIMENSIONS, overallScore } from '@/lib/rubric';
import { scoreColor } from '@/lib/score-color';
import { cn } from '@/lib/utils';

const CYCLE_MS = 4500;
const isolation = COMPUTED_CHECKS.find((c) => c.id === 'isolation')!;
const secrets = COMPUTED_CHECKS.find((c) => c.id === 'secretHygiene')!;
const HYGIENE_TONE = { green: 'success', amber: 'warning', red: 'danger' } as const;

export function HeroReportCard() {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const profile = HERO_PROFILES[index];
  const overall = overallScore(profile.scores) ?? 0;

  useEffect(() => {
    if (reduce || paused) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % HERO_PROFILES.length), CYCLE_MS);
    return () => clearInterval(timer);
  }, [reduce, paused]);

  return (
    <figure
      aria-label="Example candidate reports"
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* A soft glow around the card. closest-side fades it out before every edge of its box, so it never shows one. */}
      <div aria-hidden className="absolute -inset-x-10 -inset-y-12 -z-10 bg-[radial-gradient(closest-side,var(--muted)_60%,transparent)]" />
      <div className={cn(WINDOW_LOOK, 'bg-card p-5 sm:p-6')}>
        <div className="flex items-start justify-between gap-4">
          <div className="relative h-10 min-w-0 flex-1">
          <AnimatePresence initial={false}>
            <motion.div
              key={profile.name}
              className="absolute inset-0 flex items-center gap-3"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.3 }}
            >
              <span aria-hidden className="grid size-9 place-items-center rounded-full bg-muted text-xs font-medium">
                {profile.initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{profile.name}</p>
                <p className="text-xs whitespace-nowrap text-muted-foreground">{profile.sessions} sessions shared</p>
              </div>
            </motion.div>
          </AnimatePresence>
          </div>
          <div className="shrink-0 text-right">
            <p
              className="text-3xl font-semibold tracking-tight tabular-nums transition-colors duration-700"
              style={{ color: scoreColor(overall) }}
              aria-live="polite"
            >
              {overall.toFixed(1)}
            </p>
            <p className="text-xs text-muted-foreground">overall, out of 5</p>
          </div>
        </div>

        <div className="mt-6 space-y-3">
          {DIMENSIONS.map((d, i) => (
            <ScoreBar key={d.id} label={d.name} score={profile.scores[d.id]} delay={0.1 + i * 0.04} immediate />
          ))}
        </div>

        <div className="mt-6 border-t pt-4">
          <Badges profile={profile} />
        </div>

        {/* Each dot is a 24 × 44 px button around a small visible dot; the negative margin keeps the row 6 px tall. */}
        <div className="mt-4 -mb-[19px] flex justify-center" role="group" aria-label="Choose an example">
          {HERO_PROFILES.map((p, i) => (
            <button
              key={p.name}
              type="button"
              aria-label={`Show ${p.name}`}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className="group/dot -mt-[19px] grid h-11 w-6 place-items-center rounded-full outline-none"
            >
              <span
                aria-hidden
                className={cn(
                  'h-1.5 rounded-full transition-all duration-300 group-focus-visible/dot:outline-2 group-focus-visible/dot:outline-offset-2 group-focus-visible/dot:outline-ring',
                  i === index ? 'w-5 bg-foreground' : 'w-1.5 bg-muted-foreground/30 group-hover/dot:bg-muted-foreground/60',
                )}
              />
            </button>
          ))}
        </div>
      </div>
      <figcaption className="sr-only">Examples only. Names and scores are made up.</figcaption>
    </figure>
  );
}

// Two fixed rows, one badge each: whatever the text, the area keeps its height.
function Badges({ profile }: { profile: HeroProfile }) {
  return (
    <div className="space-y-2">
      <BadgeSlot id={`hygiene-${profile.secretHygiene}`}>
        <StatusBadge tone={HYGIENE_TONE[profile.secretHygiene]}>{secrets.values[profile.secretHygiene]}</StatusBadge>
      </BadgeSlot>
      <BadgeSlot id={`isolation-${profile.isolation}`}>
        <StatusBadge tone={profile.isolation === 'respected' ? 'success' : 'danger'}>{isolation.values[profile.isolation]}</StatusBadge>
      </BadgeSlot>
    </div>
  );
}

function BadgeSlot({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <div className="relative h-[26px]">
      <AnimatePresence initial={false}>
        <motion.div
          key={id}
          className="absolute inset-0"
          initial={{ opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -3 }}
          transition={{ duration: 0.25 }}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
