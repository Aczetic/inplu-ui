'use client';

// What 1, 3 and 5 look like for one dimension, as three small cards (2 and 4 sit between them). Used by the
// Rubric page, the campaign page's rubric panel and the AI suggestion next to a draft dimension.
// AnchorsToggle: the cards behind a "Show what 1, 3 and 5 look like" button, for rows that also hold controls (a
// whole-row accordion trigger can't contain buttons).
import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { cn } from 'cn';
import { LEVEL_LABEL, LEVELS } from '@/lib/dimensions';
import type { DimensionAnchors } from '@/lib/types';

export function AnchorCards({ anchors, stacked = false, className }: { anchors: DimensionAnchors; stacked?: boolean; className?: string }) {
  return (
    <ol className={cn('grid gap-2', !stacked && 'sm:grid-cols-3', className)}>
      {LEVELS.map((level) => (
        <li key={level} className="rounded-lg border bg-muted/30 p-3">
          <div className="mb-1.5 flex items-center gap-2">
            <span className="grid size-5 place-items-center rounded-full bg-foreground text-[11px] font-semibold text-background tabular-nums">{level}</span>
            <span className="text-xs text-muted-foreground">{LEVEL_LABEL[level]}</span>
          </div>
          <p className="text-sm leading-snug break-words">{anchors[level]}</p>
        </li>
      ))}
    </ol>
  );
}

export function AnchorsToggle({ anchors }: { anchors: DimensionAnchors | null }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!anchors) return <p className="text-xs text-muted-foreground">No descriptions of 1, 3 and 5: the evaluation uses a general 1 to 5 scale.</p>;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={id}
        className="inline-flex items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ChevronDown className={cn('size-3.5 transition-transform', open && 'rotate-180')} aria-hidden />
        {open ? 'Hide' : 'Show'} what 1, 3 and 5 look like
      </button>
      <div id={id} hidden={!open}>
        {open && <AnchorCards anchors={anchors} className="pt-1" />}
      </div>
    </>
  );
}
