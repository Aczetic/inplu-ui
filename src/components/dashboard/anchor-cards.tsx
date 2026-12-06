// What 1, 3 and 5 look like for one dimension, as three small cards (2 and 4 sit between them). Used by the
// Rubric page, the campaign page's rubric editor and the AI suggestion next to a draft dimension.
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
