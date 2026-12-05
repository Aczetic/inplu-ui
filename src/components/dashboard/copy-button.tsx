'use client';

import { Check, Copy } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

export function CopyButton({ value, label = 'Copy', className, children }: { value: string; label?: string; className?: string; children?: React.ReactNode }) {
  const [done, setDone] = useState(false);

  async function copy(e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it instead.");
    }
  }

  return (
    <Button type="button" variant="ghost" size={children ? 'xs' : 'icon-xs'} className={className} onClick={copy} aria-label={children ? undefined : label} title={label}>
      <span className="relative grid size-3 place-items-center">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={done ? 'done' : 'copy'}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.15 }}
            className="absolute"
          >
            {done ? <Check className="size-3 text-success" /> : <Copy className="size-3" />}
          </motion.span>
        </AnimatePresence>
      </span>
      {children}
      <span className="sr-only" aria-live="polite">
        {done ? 'Copied' : ''}
      </span>
    </Button>
  );
}
