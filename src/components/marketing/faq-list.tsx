// Questions and answers in an accordion, one open at a time.
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { cn } from '@/lib/utils';

export type FaqItem = { question: string; answer: React.ReactNode };

export function FaqList({ items, className }: { items: FaqItem[]; className?: string }) {
  return (
    <Accordion type="single" collapsible className={cn('border-t', className)}>
      {items.map((item) => (
        <AccordionItem key={item.question} value={item.question} className="border-b">
          <AccordionTrigger className="py-4 text-base hover:no-underline">{item.question}</AccordionTrigger>
          <AccordionContent className="pb-5 text-[15px] leading-relaxed text-pretty text-muted-foreground">{item.answer}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
