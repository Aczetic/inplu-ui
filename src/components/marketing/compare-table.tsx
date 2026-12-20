'use client';

// "Why Inplu" on the landing page: how Inplu compares with live interview tools and take-home tests.
// A table from md up, with the Inplu column set apart; on phones, one card per question with the three
// answers stacked. Rows come in one after another as they scroll into view, and a check springs in on
// each Inplu answer.
import { motion } from 'motion/react';
import { Check } from 'lucide-react';

const COLUMNS = ['Live interview tools', 'Take-home tests', 'Inplu'] as const;

const ROWS: { question: string; answers: [string, string, string] }[] = [
  { question: 'What is judged', answers: ['A chat written for the interview', 'A task made up for the test', 'Work they have already done'] },
  { question: 'Effort for the candidate', answers: ['Several steps during the interview', 'Hours, sometimes days', 'One click to share'] },
  { question: 'Roles', answers: ['Mostly one kind of role', 'Mostly coding', 'Any role that works with AI'] },
  { question: 'What comes next', answers: ['Nothing, it is one stage', 'Nothing, it is one stage', 'Live rounds, an AI interview and onboarding'] },
];

const rowIn = (i: number) => ({
  initial: { opacity: 0, y: 10 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.8 },
  transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const, delay: i * 0.1 },
});

function InpluCheck({ i }: { i: number }) {
  return (
    <motion.span
      aria-hidden
      className="grid size-5 shrink-0 place-items-center rounded-full bg-background text-foreground"
      initial={{ scale: 0, rotate: -30 }}
      whileInView={{ scale: 1, rotate: 0 }}
      viewport={{ once: true, amount: 0.8 }}
      transition={{ type: 'spring', stiffness: 420, damping: 16, delay: 0.25 + i * 0.1 }}
    >
      <Check className="size-3" strokeWidth={2.5} />
    </motion.span>
  );
}

export function CompareTable() {
  return (
    <>
      <table className="hidden w-full table-fixed border-separate border-spacing-0 text-left md:table">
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
              <motion.tr key={row.question} {...rowIn(i)}>
                <th scope="row" className="border-t px-0 py-4 pr-4 text-sm font-medium">
                  {row.question}
                </th>
                <td className="border-t px-5 py-4 text-sm text-muted-foreground">{row.answers[0]}</td>
                <td className="border-t px-5 py-4 text-sm text-muted-foreground">{row.answers[1]}</td>
                <td className={`border-t border-background/15 bg-foreground px-5 py-4 text-sm font-medium text-background ${last ? 'rounded-b-2xl' : ''}`}>
                  <span className="flex items-center gap-2.5">
                    <InpluCheck i={i} />
                    {row.answers[2]}
                  </span>
                </td>
              </motion.tr>
            );
          })}
        </tbody>
      </table>

      <ul className="space-y-3 md:hidden">
        {ROWS.map((row, i) => (
          <motion.li key={row.question} {...rowIn(0)} className="overflow-hidden rounded-2xl border bg-card">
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
              <InpluCheck i={i} />
              <span>
                <span className="sr-only">Inplu: </span>
                {row.answers[2]}
              </span>
            </div>
          </motion.li>
        ))}
      </ul>
    </>
  );
}
