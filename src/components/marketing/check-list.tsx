// A plain list with a small check mark in front of each line.
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export function CheckList({ items, className, icon: Icon = Check }: { items: React.ReactNode[]; className?: string; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <ul className={cn('space-y-3', className)}>
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 text-[15px] leading-relaxed">
          <span aria-hidden className="mt-1 grid size-4.5 shrink-0 place-items-center rounded-full border">
            <Icon className="size-3" />
          </span>
          <span className="text-pretty">{item}</span>
        </li>
      ))}
    </ul>
  );
}
