'use client';

// Small motion helpers. MotionConfig in the dashboard layout sets reducedMotion="user", so transforms
// switch off for people who ask for less motion; opacity fades stay.
import { animate, motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';
import { useEffect, useRef } from 'react';

export function FadeIn({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut', delay }}
    >
      {children}
    </motion.div>
  );
}

// Parent + child variants for staggered lists.
export const staggerParent = { hidden: {}, show: { transition: { staggerChildren: 0.035 } } };
export const staggerChild = {
  hidden: { opacity: 0, y: 4 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' as const } },
};

export function StaggerList({ children, className, as = 'ul' }: { children: React.ReactNode; className?: string; as?: 'ul' | 'div' | 'ol' }) {
  const Comp = as === 'div' ? motion.div : as === 'ol' ? motion.ol : motion.ul;
  return (
    <Comp className={className} variants={staggerParent} initial="hidden" animate="show">
      {children}
    </Comp>
  );
}

export function StaggerItem({ children, className, as = 'li', ...rest }: { children: React.ReactNode; className?: string; as?: 'li' | 'div' } & Omit<HTMLMotionProps<'li'>, 'children'>) {
  const Comp = as === 'div' ? motion.div : motion.li;
  return (
    <Comp className={className} variants={staggerChild} {...(rest as object)}>
      {children}
    </Comp>
  );
}

// A card that lifts a little on hover.
export function HoverLift({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div className={className} whileHover={{ y: -2 }} transition={{ type: 'spring', stiffness: 400, damping: 30 }}>
      {children}
    </motion.div>
  );
}

// A number that counts up from 0 (or the previous value) on mount.
export function CountUp({ value, decimals = 0, className }: { value: number; decimals?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduce) {
      node.textContent = value.toFixed(decimals);
      from.current = value;
      return;
    }
    const controls = animate(from.current, value, {
      duration: 0.8,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => (node.textContent = v.toFixed(decimals)),
    });
    from.current = value;
    return () => controls.stop();
  }, [value, decimals, reduce]);

  return (
    <span ref={ref} className={className} aria-label={value.toFixed(decimals)}>
      {(0).toFixed(decimals)}
    </span>
  );
}
