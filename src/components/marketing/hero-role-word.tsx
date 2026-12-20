'use client';

// The role in the hero headline ("See how your next engineer really works with AI"), changing every few
// seconds to show Inplu isn't only for engineers. It sits on a line of its own, so the rest of the headline
// never re-flows as the word changes length. Screen readers get a plain headline instead (see page.tsx),
// and people who ask for less motion see the first role only.
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useReduceMotion } from '@/components/marketing/scene-kit';

const ROLES = ['engineer', 'designer', 'analyst', 'product lead', 'marketer'];
const WORD_MS = 2600;

export function HeroRoleWord() {
  const reduce = useReduceMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % ROLES.length), WORD_MS);
    return () => clearInterval(timer);
  }, [reduce]);

  return (
    <span className="relative block overflow-hidden pb-[0.08em] whitespace-nowrap">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={ROLES[index]}
          className="inline-block"
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-100%', opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          {ROLES[index]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
