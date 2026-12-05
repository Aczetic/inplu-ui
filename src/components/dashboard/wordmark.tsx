import { cn } from 'cn';
import { PRODUCT_NAME } from '@/lib/brand';

// The product glyph: a square with a cursor and a prompt arrow.
export function WordmarkGlyph({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('grid size-6 shrink-0 place-items-center rounded-md bg-foreground text-background', className)}>
      <svg viewBox="0 0 16 16" className="size-[60%]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 3.5v9" />
        <path d="M8.5 6.5 11 9l-2.5 2.5" />
      </svg>
    </span>
  );
}

// Glyph and product name.
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', className)}>
      <WordmarkGlyph />
      <span>{PRODUCT_NAME}</span>
    </span>
  );
}
