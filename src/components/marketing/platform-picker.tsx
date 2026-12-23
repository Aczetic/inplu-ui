// "Which coding agent do you use?": one card per tool in PLATFORMS (src/lib/brand.ts). Tools with a guide
// link to it (carrying ?code=, or else ?c=, along: see CodeLink); the others show as coming soon. The first
// tool, which works today, spans both columns, and the rest sit two a row, so no cell is left empty. Used by /start, both
// on its own and after a candidate asks for their code on a campaign's careers-page link.
import { ArrowRight } from 'lucide-react';
import { CodeLink } from '@/components/marketing/code-link';
import { Reveal } from '@/components/marketing/reveal';
import { CONTACT_EMAIL, PLATFORMS } from '@/lib/brand';
import { cn } from '@/lib/utils';

export function PlatformPicker({ className }: { className?: string }) {
  return (
    <section aria-labelledby="platform-title" className={className}>
      <h2 id="platform-title" className="text-sm font-medium">
        Which coding agent do you use?
      </h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {PLATFORMS.map((p, i) => (
          <Reveal key={p.id} delay={i * 0.04} className={cn('h-full', i === 0 && 'sm:col-span-2')}>
            <li className="h-full">
              {p.path ? (
                <CodeLink
                  href={p.path}
                  className="group flex h-full items-center justify-between gap-3 rounded-2xl border bg-card p-5 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-foreground/30 hover:shadow-[0_16px_32px_-20px_rgb(0_0_0/0.25)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span>
                    <span className="block font-medium">{p.name}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">Available</span>
                  </span>
                  <ArrowRight aria-hidden className="size-4 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-foreground" />
                </CodeLink>
              ) : (
                <div aria-disabled className="flex h-full items-center justify-between gap-3 rounded-2xl border border-dashed p-5">
                  <span>
                    <span className="block font-medium text-muted-foreground">{p.name}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">Support coming soon</span>
                  </span>
                  <span className="rounded-[5px] border px-2 py-0.5 text-xs text-muted-foreground">Soon</span>
                </div>
              )}
            </li>
          </Reveal>
        ))}
      </ul>
      <p className="mt-6 text-sm text-balance text-muted-foreground">
        Use a tool that isn’t ready yet? Write to{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-foreground underline underline-offset-4">
          {CONTACT_EMAIL}
        </a>{' '}
        and tell us which one, so we can let the hiring team know.
      </p>
      <p className="mt-3 text-sm text-pretty text-muted-foreground">
        Already submitted?{' '}
        <CodeLink href="/status" className="text-foreground underline underline-offset-4">
          Check your status
        </CodeLink>
        .
      </p>
    </section>
  );
}
