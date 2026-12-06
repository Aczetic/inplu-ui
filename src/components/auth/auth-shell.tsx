'use client';

// The frame around sign-in, sign-up and share links: a back link and theme toggle on top, the wordmark,
// one card, and an optional line below it. The card fades in once; the steps inside it animate on their own.
import { ArrowLeft } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import Link from 'next/link';
import { Wordmark } from '@/components/dashboard/wordmark';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';

export function AuthShell({ children, below }: { children: React.ReactNode; below?: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <main className="relative flex min-h-dvh flex-1 flex-col items-center justify-center bg-muted/30 px-4 py-20">
        <div className="absolute top-4 right-4 left-4 flex items-center justify-between">
          <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
            <Link href="/">
              <ArrowLeft />
              Back to home
            </Link>
          </Button>
          <ThemeToggle />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="w-full max-w-sm"
        >
          <div className="mb-6 flex justify-center">
            <Wordmark className="text-lg" />
          </div>
          <div className="overflow-hidden rounded-xl border bg-card p-6 text-card-foreground shadow-sm">{children}</div>
          {below}
        </motion.div>
      </main>
    </MotionConfig>
  );
}

// One step of a multi-step card (details, then the code). A change of `stepKey` slides the old step out
// and the new one in, a few pixels only; with reduced motion they just swap.
export function AuthStep({ stepKey, children }: { stepKey: string; children: React.ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={stepKey}
        initial={{ opacity: 0, x: 12 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -12 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

// The small line under the card: "New here? Create an account".
export function AuthSwitch({ question, href, label }: { question: string; href: string; label: string }) {
  return (
    <p className="mt-6 text-center text-sm text-muted-foreground">
      {question}{' '}
      <Link href={href} className="font-medium text-foreground underline-offset-4 hover:underline">
        {label}
      </Link>
    </p>
  );
}
