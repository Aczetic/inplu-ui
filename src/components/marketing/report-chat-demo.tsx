'use client';

// The "Ask about this candidate" chat, beside the example report as the picture for that part of it. Before
// anything is asked it shows the real chat's empty state at the top (the suggested questions,
// src/lib/report-chat.ts), so the space above the box isn't bare while the question types itself in. Once a
// third of it has scrolled into view the question types in, it's sent, the dots show while the answer comes,
// then the answer arrives. It plays once, and shows the answer straight away with reduced motion. Made up, like
// the rest of the report.
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp } from 'lucide-react';
import { useState } from 'react';
import { Bubble, Typing, usePhase, useTyped } from '@/components/marketing/scene-kit';
import { SUGGESTED_QUESTIONS } from '@/lib/report-chat';
import { cn } from '@/lib/utils';

const QUESTION = 'How careful were they with verification?';
const ANSWER =
  'Fairly, but not every time. They ran the tests after most changes, and twice moved on while one was still failing. Ask how they decide a change is\u00a0done.';

export function ReportChatDemo({ className }: { className?: string }) {
  const [seen, setSeen] = useState(false);
  // min-w-0: the question typing into the one-line box must never widen its column.
  return (
    <motion.div
      onViewportEnter={() => setSeen(true)}
      viewport={{ once: true, amount: 0.33 }}
      className={cn('min-w-0 rounded-xl border bg-card p-4', className)}
    >
      <Chat idle={!seen} />
    </motion.div>
  );
}

function Chat({ idle }: { idle: boolean }) {
  // typing starts → sent → answer arrives
  const phase = usePhase([300, 300 + QUESTION.length * 35 + 300, 3600], idle);
  const typed = useTyped(QUESTION, phase >= 1);
  const sent = phase >= 2;
  return (
    <>
      {/* Layers in one grid cell: a hidden copy of the finished chat holds its height, so nothing moves when the
          question goes or the answer arrives; the empty state sits at the top in a layer of its own (so it can
          fade out without stacking up with the first message), and the messages sit above the box. */}
      <div className="grid">
        <div aria-hidden className="invisible col-start-1 row-start-1 flex flex-col justify-end gap-2">
          <Bubble side="right" who="You" still>
            {QUESTION}
          </Bubble>
          <Bubble side="left" who="Inplu" still>
            {ANSWER}
          </Bubble>
        </div>
        <AnimatePresence initial={false}>
          {!sent && (
            // The same line and suggestions as the dashboard's chat (components/candidate/report-chat.tsx), drawn
            // softly here, as part of the picture rather than buttons.
            <motion.div key="empty" exit={{ opacity: 0, transition: { duration: 0.15 } }} className="col-start-1 row-start-1 space-y-2">
              <p className="text-sm text-pretty text-muted-foreground">Ask anything about this candidate’s sessions, or start with one of these:</p>
              <p className="flex flex-wrap gap-1.5">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <span key={q} className="rounded-md bg-muted/70 px-2 py-1 text-xs text-muted-foreground">
                    {q}
                  </span>
                ))}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
        <div role="group" aria-label="Example question and answer" className="col-start-1 row-start-1 flex flex-col justify-end gap-2">
          <AnimatePresence initial={false}>
            {sent && (
              <Bubble key="q" side="right" who="You">
                {QUESTION}
              </Bubble>
            )}
            {phase >= 3 && (
              <Bubble key="a" side="left" who="Inplu">
                {ANSWER}
              </Bubble>
            )}
          </AnimatePresence>
          {/* Outside AnimatePresence, so the dots go the moment the answer comes, never both at once taller than the space held. */}
          {sent && phase < 3 && <Typing side="left" />}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 rounded-lg border px-3 py-2">
        {/* w-0 flex-1: the box's width comes from the card, never from the text typed into it. */}
        <span className={cn('w-0 flex-1 truncate text-sm', !typed || sent ? 'text-muted-foreground' : '')}>
          {sent || !typed ? 'Ask a question' : typed}
        </span>
        <motion.span
          aria-hidden
          className="grid size-6 shrink-0 place-items-center rounded-md bg-foreground text-background"
          animate={phase === 2 ? { scale: [1, 0.9, 1] } : {}}
          transition={{ duration: 0.25 }}
        >
          <ArrowUp className="size-3.5" />
        </motion.span>
      </div>
      <p className="mt-3 text-xs text-pretty text-muted-foreground">Answers come from the report only, never from the candidate’s prompts.</p>
    </>
  );
}
