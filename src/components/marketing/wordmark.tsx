// The Inplu wordmark: a small solid mark and the product name.
import Link from 'next/link';
import { BrandMark } from '@/components/brand-mark';
import { PRODUCT_NAME } from '@/lib/brand';
import { cn } from '@/lib/utils';

export function Wordmark({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn('inline-flex items-center gap-2.5 rounded-md text-[19px] font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50', className)}>
      <BrandMark />
      {PRODUCT_NAME}
    </Link>
  );
}
