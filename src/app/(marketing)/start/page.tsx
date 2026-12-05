import { Ban, Check, FolderClosed, KeyRound, ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CheckList } from '@/components/marketing/check-list';
import { FaqList, type FaqItem } from '@/components/marketing/faq-list';
import { Reveal } from '@/components/marketing/reveal';
import { StartFlowFallback, StartFlowFromUrl } from '@/components/marketing/start-flow';
import { PRODUCT_NAME, SUPPORT_EMAIL } from '@/lib/brand';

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
    answer: 'No. They see the analysis of how you worked: scores, two checks and some follow-up questions. Not your prompts.',
  },
  {
    question: 'Can I choose which sessions to share?',
    answer: 'Yes. You can share all of them or go through them one by one. Sessions you don’t pick are never uploaded.',
  },
  {
    question: 'What if a session contains a secret?',
    answer:
      'It is removed before anything is saved. The report does say where secrets showed up, because that is one of the two checks, but the secret itself is never shown.',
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

export default function StartPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-14 pb-24 sm:px-6 sm:pt-20">
      <Reveal>
        <p className="font-mono text-xs tracking-wide text-muted-foreground uppercase">For candidates</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] text-balance sm:text-5xl">Share how you work with Claude Code.</h1>
        <p className="mt-5 text-lg text-pretty text-muted-foreground">
          A hiring team invited you to share a few of your past Claude Code sessions. They’ll see an analysis of how you work, not your
          prompts. You choose what to share, and you can stop at any point before you submit.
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
            What gets shared and what doesn’t
          </h2>
        </Reveal>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Reveal className="h-full">
            <div className="h-full rounded-2xl border bg-card p-6">
              <h3 className="flex items-center gap-2 font-medium">
                <ShieldCheck aria-hidden className="size-4" />
                Shared, after cleaning
              </h3>
              <CheckList
                className="mt-5"
                icon={Check}
                items={[
                  'The sessions you pick, and nothing else.',
                  'What happened in them: your requests, the agent’s replies, and what it ran and changed.',
                  'All of it with secrets and personal details like usernames removed before it is saved.',
                ]}
              />
            </div>
          </Reveal>
          <Reveal delay={0.08} className="h-full">
            <div className="h-full rounded-2xl border bg-card p-6">
              <h3 className="flex items-center gap-2 font-medium">
                <Ban aria-hidden className="size-4" />
                Not shared
              </h3>
              <CheckList
                className="mt-5"
                icon={Ban}
                items={[
                  'Sessions you don’t pick.',
                  'The session you run the share command in.',
                  'Secrets: API keys, passwords, tokens, private keys.',
                  'Raw transcripts. They are never stored.',
                  'Your prompts, with the hiring team. They see the analysis only.',
                ]}
              />
            </div>
          </Reveal>
        </div>
      </section>

      <section aria-labelledby="before-title" className="mt-20">
        <Reveal>
          <h2 id="before-title" className="text-2xl font-semibold tracking-tight">
            Before you start
          </h2>
        </Reveal>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Reveal className="h-full">
            <div className="h-full rounded-2xl border p-6">
              <FolderClosed aria-hidden className="size-5" />
              <h3 className="mt-4 font-medium">Use a separate project folder</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-pretty text-muted-foreground">
                Keep each project in its own folder. The report notes any work that reached outside the project folder.
              </p>
            </div>
          </Reveal>
          <Reveal delay={0.08} className="h-full">
            <div className="h-full rounded-2xl border p-6">
              <KeyRound aria-hidden className="size-5" />
              <h3 className="mt-4 font-medium">Don’t paste secrets</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-pretty text-muted-foreground">
                Secrets are removed before anything is saved, but a key typed into a prompt still counts against you in the secret check.
              </p>
            </div>
          </Reveal>
        </div>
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
          Something else? Write to{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-foreground underline underline-offset-4">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </section>
    </div>
  );
}
