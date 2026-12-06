// Downloads page for candidates, reached from the invite email (/start?code=…). The candidate picks the coding
// agent they use and goes to its guide; the invite code travels along in the link. Tools without a
// guide yet show as coming soon. The list lives in PLATFORMS (src/lib/brand.ts).
import { ArrowRight } from 'lucide-react';
import type { Metadata } from 'next';
import { CodeLink } from '@/components/marketing/code-link';
import { Reveal } from '@/components/marketing/reveal';
import { PLATFORMS, PRODUCT_NAME, CONTACT_EMAIL } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Share your coding sessions',
  description: `Choose the coding agent you use and share past sessions with ${PRODUCT_NAME}.`,
  robots: { index: false },
};

export default function StartPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-14 pb-24 sm:px-6 sm:pt-20">
      <Reveal>
        <p className="text-base font-medium text-muted-foreground">For candidates</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] text-balance sm:text-5xl">Share how you work with coding agents.</h1>
        <p className="mt-5 text-lg text-pretty text-muted-foreground">
          A hiring team invited you to share a few of your past coding-agent sessions. They’ll see an analysis of how you work, not your
          prompts. Start by choosing the tool you use.
        </p>
      </Reveal>

      <section aria-labelledby="platform-title" className="mt-12">
        <h2 id="platform-title" className="text-sm font-medium">
          Which coding agent do you use?
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {PLATFORMS.map((p, i) => (
            <Reveal key={p.id} delay={i * 0.04} className="h-full">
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
        <p className="mt-6 text-sm text-pretty text-muted-foreground">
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
    </div>
  );
}
