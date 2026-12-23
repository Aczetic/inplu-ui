// Questions and answers in an accordion, one open at a time.
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { cn } from '@/lib/utils';

export type FaqItem = { question: string; answer: React.ReactNode };

export function FaqList({ items, className }: { items: FaqItem[]; className?: string }) {
  return (
    <Accordion type="single" collapsible className={cn('border-t', className)}>
      {items.map((item) => (
        <AccordionItem key={item.question} value={item.question} className="border-b">
          {/* font-medium like the page's other titles; the chevron (16 px) moved down 4 px to the middle of the first 24 px line. */}
          <AccordionTrigger className="py-4 text-base font-medium hover:no-underline [&_[data-slot=accordion-trigger-icon]]:mt-1">
            {item.question}
          </AccordionTrigger>
          <AccordionContent className="pb-5 text-[15px] leading-relaxed text-pretty text-muted-foreground">{item.answer}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
