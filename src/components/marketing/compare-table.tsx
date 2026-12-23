'use client';

// "Why Inplu" on the landing page: how Inplu compares with live interview tools and take-home tests.
// A table from lg up, with the Inplu column set apart (and given more room, so its answers wrap evenly); below
// lg, one card per question with the three answers stacked, two cards a row from sm. Rows come in one after
// another each time they scroll into view, and a check springs in on each Inplu answer. With reduced motion
// they show once and stay.
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { useEntries, useReduceMotion } from '@/components/marketing/scene-kit';

const COLUMNS = ['Live interview tools', 'Take-home tests', 'Inplu'] as const;

// The Inplu column: black in light mode; in dark mode a raised panel lighter than the section, edged with a
// hairline on its sides (and top and bottom on its first and last cells), so it still stands out.
const INPLU = 'bg-foreground text-background dark:bg-muted dark:text-foreground';
const INPLU_SIDES = 'dark:shadow-[inset_1px_0_0_0_var(--border),inset_-1px_0_0_0_var(--border)]';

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
        className="hidden w-full table-fixed border-separate border-spacing-0 text-left lg:table"
      >
        <caption className="sr-only">How Inplu compares with live interview tools and take-home tests</caption>
        <thead>
          <tr>
            <td className="w-[18%]" />
            {COLUMNS.map((c) => (
              <th
                key={c}
                scope="col"
                className={
                  c === 'Inplu'
                    ? `rounded-t-2xl px-5 pt-5 pb-3 text-sm font-semibold ${INPLU} dark:shadow-[inset_1px_0_0_0_var(--border),inset_-1px_0_0_0_var(--border),inset_0_1px_0_0_var(--border)]`
                    : 'w-[23%] px-5 pt-5 pb-3 text-sm font-medium text-muted-foreground'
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
                <th scope="row" className="border-t px-0 py-4 pr-4 text-sm font-medium text-pretty">
                  {row.question}
                </th>
                <td className="border-t px-5 py-4 text-sm text-pretty text-muted-foreground">{row.answers[0]}</td>
                <td className="border-t px-5 py-4 text-sm text-pretty text-muted-foreground">{row.answers[1]}</td>
                <td
                  className={`border-t border-background/15 px-5 py-4 text-sm font-medium dark:border-border ${INPLU} ${
                    last ? 'rounded-b-2xl dark:shadow-[inset_1px_0_0_0_var(--border),inset_-1px_0_0_0_var(--border),inset_0_-1px_0_0_var(--border)]' : INPLU_SIDES
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <InpluCheck i={i} shown={shown} />
                    <span className="text-pretty">{row.answers[2]}</span>
                  </span>
                </td>
              </motion.tr>
            );
          })}
        </tbody>
      </motion.table>

      <ul className="grid gap-3 sm:grid-cols-2 lg:hidden">
        {ROWS.map((row) => (
          <PhoneCard key={row.question} row={row} />
        ))}
      </ul>
    </>
  );
}

// Below lg each card comes in by itself as it scrolls into view. The <li> watches the viewport and stays
// mounted; the card inside it remounts on each entry and fills the grid cell, with the Inplu answer along its
// foot. Each answer sits under its label rather than beside it, so a narrow card never squeezes either.
function PhoneCard({ row }: { row: (typeof ROWS)[number] }) {
  const { entries, enter, shown } = useRowsIn();
  return (
    <motion.li onViewportEnter={enter} viewport={{ amount: 0.6 }} className="flex">
      <motion.div key={entries} {...rowIn(0, shown)} className="flex flex-1 flex-col overflow-hidden rounded-2xl border bg-card">
        <p className="px-4 pt-4 text-sm font-medium">{row.question}</p>
        <dl className="mt-3 flex-1 space-y-2.5 px-4 pb-4 text-sm">
          {COLUMNS.slice(0, 2).map((c, n) => (
            <div key={c}>
              <dt className="text-muted-foreground">{c}</dt>
              <dd className="text-pretty">{row.answers[n]}</dd>
            </div>
          ))}
        </dl>
        <div className={`flex items-center gap-2.5 px-4 py-3 text-sm font-medium dark:border-t ${INPLU}`}>
          <InpluCheck i={0} shown={shown} />
          <span className="text-pretty">
            <span className="sr-only">Inplu: </span>
            {row.answers[2]}
          </span>
        </div>
      </motion.div>
    </motion.li>
  );
}
