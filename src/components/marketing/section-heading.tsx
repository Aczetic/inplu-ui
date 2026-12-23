// The headline and lead used at the top of each landing section.
import { cn } from '@/lib/utils';

type SectionHeadingProps = {
  title: React.ReactNode;
  lead?: React.ReactNode;
  className?: string;
  id?: string;
};

export function SectionHeading({ title, lead, className, id }: SectionHeadingProps) {
  return (
    <div className={cn('max-w-2xl', className)}>
      <h2 id={id} className="text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem] sm:leading-tight">
        {title}
      </h2>
      {lead && <p className="mt-4 text-base text-balance text-muted-foreground sm:text-lg">{lead}</p>}
    </div>
  );
}
