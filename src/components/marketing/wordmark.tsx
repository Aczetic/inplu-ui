// The Inplu wordmark: a small solid mark and the product name.
import Link from 'next/link';
import { PRODUCT_NAME } from '@/lib/brand';
import { cn } from '@/lib/utils';

export function Wordmark({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn('inline-flex items-center gap-2 rounded-md text-[15px] font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50', className)}>
      <span aria-hidden className="relative grid size-5 place-items-center rounded-[6px] bg-foreground">
        <span className="h-2.5 w-[3px] rounded-full bg-background" />
        <span className="absolute top-1 right-1 size-[3px] rounded-full bg-background" />
      </span>
      {PRODUCT_NAME}
    </Link>
  );
}
