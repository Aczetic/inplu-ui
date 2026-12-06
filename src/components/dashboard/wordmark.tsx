import { BrandMark } from '@/components/brand-mark';
import { PRODUCT_NAME } from '@/lib/brand';
import { cn } from '@/lib/utils';

// The mark on its own, for the sidebar header.
export function WordmarkGlyph({ className }: { className?: string }) {
  return <BrandMark className={cn('size-6', className)} />;
}

// Mark and product name, for the sign-in and sign-up pages.
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', className)}>
      <BrandMark className="size-6" />
      <span>{PRODUCT_NAME}</span>
    </span>
  );
}
