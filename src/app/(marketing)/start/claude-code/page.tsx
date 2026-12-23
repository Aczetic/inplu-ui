import { ArrowLeft, Ban, ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CheckList } from '@/components/marketing/check-list';
import { CodeLink } from '@/components/marketing/code-link';
import { FaqList, type FaqItem } from '@/components/marketing/faq-list';
import { Reveal } from '@/components/marketing/reveal';
import { StartFlowFallback, StartFlowFromUrl } from '@/components/marketing/start-flow';
import { PRODUCT_NAME, CONTACT_EMAIL } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Share your Claude Code sessions',
  description: `Install the ${PRODUCT_NAME} plugin with your invite code and choose which Claude Code sessions to share.`,
  robots: { index: false },
};

const FAQ: FaqItem[] = [
  {
    question: 'Is this a test?',
    answer: 'No. There is nothing to build or solve. You share work you have already done with Claude Code.',
  },
  {
    question: 'Will the hiring team read my prompts?',
    answer: 'No. They see an analysis of how you worked.',
  },
  {
    question: 'Can I choose which sessions to share?',
    answer: 'Yes. You can share all of them, type the numbers of the ones you want, or go through them one by one. Sessions you don’t pick are never uploaded.',
  },
  {
    question: 'What if a session contains a secret?',
    answer:
      'It is stripped and discarded before analysis begins.',
  },
  {
    question: 'What if a session can’t be cleaned?',
    answer: 'It is refused and discarded. Nothing from it is kept.',
  },
  {
    question: 'How long is my data kept?',
    answer: 'Raw transcripts are never stored. Cleaned sessions are kept for a set retention period after you submit, then deleted.',
  },
];

export default function ClaudeCodeStartPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-14 pb-24 sm:px-6 sm:pt-20">
      <Reveal>
        <CodeLink
          href="/start"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground pointer-coarse:-my-3 pointer-coarse:py-3"
        >
          <ArrowLeft aria-hidden className="size-4" />
          Choose a different tool
        </CodeLink>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] text-balance sm:text-5xl">Share how you work with Claude Code.</h1>
        <p className="mt-5 text-lg text-balance text-muted-foreground">
          A hiring team invited you to share a few of your past Claude Code sessions. They’ll see an analysis of how you work, not your
          prompts. You choose what to share, and you can stop at any point before&nbsp;you&nbsp;submit.
        </p>
      </Reveal>

      <div className="mt-12">
        <Suspense fallback={<StartFlowFallback />}>
          <StartFlowFromUrl />
        </Suspense>
      </div>

      <section aria-labelledby="shared-title" className="mt-20">
        <Reveal>
          <h2 id="shared-title" className="text-2xl font-semibold tracking-tight">
            What gets shared
          </h2>
        </Reveal>
        {/* Every line here must stay true to what the backend does (AGENTS.md rule 4): the hiring team only
            ever sees the analysis; secrets and usernames are removed when a session arrives, before it is
            saved or analysed, and never stored. */}
        <Reveal>
          <div className="mt-6 rounded-2xl border bg-card p-6 sm:p-8">
            <p className="flex items-start gap-3 text-lg font-medium text-pretty">
              <ShieldCheck aria-hidden className="mt-1 size-5 shrink-0" />
              Only the analysis of your work is shared with the hiring team.
            </p>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <div>
                <h3 className="text-sm font-medium text-balance text-muted-foreground">Never shared with the hiring team</h3>
                <CheckList
                  className="mt-3"
                  icon={Ban}
                  items={[
                    'Your code, and details of your projects such as their architecture, file names and internal names.',
                    'Your prompts and the agent’s replies.',
                    'Personal information in your sessions.',
                    'Sessions you don’t pick, and the session you share from.',
                  ]}
                />
              </div>
              <div>
                <h3 className="text-sm font-medium text-balance text-muted-foreground">Stripped and discarded before analysis begins</h3>
                <CheckList
                  className="mt-3"
                  icon={Ban}
                  items={[
                    'Secrets: API keys, passwords, tokens, private keys and connection strings.',
                    'Your username on your computer.',
                    'None of these are ever stored.',
                  ]}
                />
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <section aria-labelledby="start-faq-title" className="mt-20">
        <Reveal>
          <h2 id="start-faq-title" className="text-2xl font-semibold tracking-tight">
            Questions
          </h2>
        </Reveal>
        <Reveal delay={0.05}>
          <FaqList items={FAQ} className="mt-6" />
        </Reveal>
        <p className="mt-8 text-sm text-muted-foreground">
          Already submitted?{' '}
          <CodeLink href="/status" className="text-foreground underline underline-offset-4">
            Check your status
          </CodeLink>
          . Something else? Write to{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-foreground underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </section>
    </div>
  );
}
