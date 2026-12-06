// The Inplu mark: a rounded dark square with a light bar and a dot at its top right. The one place the
// mark is drawn in the app, used by the website, the dashboard and the sign-in pages. The favicon
// (src/app/icon.svg) and the emails draw the same shape.
import { cn } from '@/lib/utils';

// `className` sets the size (default size-7); the bar and dot scale with it.
export function BrandMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('relative grid size-7 shrink-0 place-items-center rounded-[28%] bg-foreground', className)}>
      <span className="h-1/2 w-[14%] rounded-full bg-background" />
      <span className="absolute top-[21%] right-[21%] size-[14%] rounded-full bg-background" />
    </span>
  );
}
