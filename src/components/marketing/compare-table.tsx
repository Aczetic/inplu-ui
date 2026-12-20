'use client';

// "Why Inplu" on the landing page: how Inplu compares with live interview tools and take-home tests.
// A table from md up, with the Inplu column set apart; on phones, one card per question with the three
// answers stacked. Rows come in one after another each time they scroll into view, and a check springs in
// on each Inplu answer. With reduced motion they show once and stay.
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { useEntries, useReduceMotion } from '@/components/marketing/scene-kit';

const COLUMNS = ['Live interview tools', 'Take-home tests', 'Inplu'] as const;

const ROWS: { question: string; answers: [string, string, string] }[] = [
  { question: 'What is judged', answers: ['How they answer on the day', 'An exercise written for hiring', 'Work they did before they applied'] },
  { question: 'Effort for the candidate', answers: ['Time set aside for a live session', 'Hours, sometimes days', 'A few minutes, nothing new to do'] },
  { question: 'Roles', answers: ['Often built for engineers', 'Mostly coding', 'Any role that works with AI'] },
  { question: 'What comes next', answers: ['Nothing built from it', 'Nothing built from it', 'Live rounds, an AI interview and onboarding'] },
];

// Rows (or phone cards) remount on each entry, so they come in again. `shown` is false until first seen.
function useRowsIn() {
  const [entries, enter] = useEntries();
  const reduce = useReduceMotion();
  return { entries, enter, shown: entries > 0 || reduce };
}

const rowIn = (i: number, shown: boolean) => ({
  initial: { opacity: 0, y: 10 },
  animate: shown ? { opacity: 1, y: 0 } : undefined,
  transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const, delay: i * 0.1 },
});

function InpluCheck({ i, shown }: { i: number; shown: boolean }) {
  return (
    <motion.span
      aria-hidden
      className="grid size-5 shrink-0 place-items-center rounded-full bg-background text-foreground"
      initial={{ scale: 0, rotate: -30 }}
      animate={shown ? { scale: 1, rotate: 0 } : undefined}
      transition={{ type: 'spring', stiffness: 420, damping: 16, delay: 0.25 + i * 0.1 }}
    >
      <Check className="size-3" strokeWidth={2.5} />
    </motion.span>
  );
}

export function CompareTable() {
  const { entries, enter, shown } = useRowsIn();
  return (
    <>
      <motion.table
        onViewportEnter={enter}
        viewport={{ amount: 0.4 }}
        className="hidden w-full table-fixed border-separate border-spacing-0 text-left md:table"
      >
        <caption className="sr-only">How Inplu compares with live interview tools and take-home tests</caption>
        <thead>
          <tr>
            <td className="w-[22%]" />
            {COLUMNS.map((c) => (
              <th
                key={c}
                scope="col"
                className={
                  c === 'Inplu'
                    ? 'rounded-t-2xl bg-foreground px-5 pt-5 pb-3 text-sm font-semibold text-background'
                    : 'px-5 pt-5 pb-3 text-sm font-medium text-muted-foreground'
                }
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row, i) => {
            const last = i === ROWS.length - 1;
            return (
              <motion.tr key={`${row.question}-${entries}`} {...rowIn(i, shown)}>
                <th scope="row" className="border-t px-0 py-4 pr-4 text-sm font-medium">
                  {row.question}
                </th>
                <td className="border-t px-5 py-4 text-sm text-muted-foreground">{row.answers[0]}</td>
                <td className="border-t px-5 py-4 text-sm text-muted-foreground">{row.answers[1]}</td>
                <td className={`border-t border-background/15 bg-foreground px-5 py-4 text-sm font-medium text-background ${last ? 'rounded-b-2xl' : ''}`}>
                  <span className="flex items-center gap-2.5">
                    <InpluCheck i={i} shown={shown} />
                    {row.answers[2]}
                  </span>
                </td>
              </motion.tr>
            );
          })}
        </tbody>
      </motion.table>

      <ul className="space-y-3 md:hidden">
        {ROWS.map((row) => (
          <PhoneCard key={row.question} row={row} />
        ))}
      </ul>
    </>
  );
}

// On phones each card comes in by itself as it scrolls into view. The <li> watches the viewport and stays
// mounted; the card inside it remounts on each entry.
function PhoneCard({ row }: { row: (typeof ROWS)[number] }) {
  const { entries, enter, shown } = useRowsIn();
  return (
    <motion.li onViewportEnter={enter} viewport={{ amount: 0.6 }}>
      <motion.div key={entries} {...rowIn(0, shown)} className="overflow-hidden rounded-2xl border bg-card">
        <p className="px-4 pt-4 text-sm font-medium">{row.question}</p>
        <dl className="mt-2 space-y-2 px-4 pb-3 text-sm">
          {COLUMNS.slice(0, 2).map((c, n) => (
            <div key={c} className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{c}</dt>
              <dd className="text-right">{row.answers[n]}</dd>
            </div>
          ))}
        </dl>
        <div className="flex items-center gap-2.5 bg-foreground px-4 py-3 text-sm font-medium text-background">
          <InpluCheck i={0} shown={shown} />
          <span>
            <span className="sr-only">Inplu: </span>
            {row.answers[2]}
          </span>
        </div>
      </motion.div>
    </motion.li>
  );
}
