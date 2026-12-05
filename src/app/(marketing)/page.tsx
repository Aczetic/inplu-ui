import { ArrowRight, Check, EyeOff, FileChartColumn, ListChecks, Mail } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckList } from '@/components/marketing/check-list';
import { FaqList, type FaqItem } from '@/components/marketing/faq-list';
import { HeroReportCard } from '@/components/marketing/hero-report-card';
import { DEMO_HREF } from '@/components/marketing/nav-links';
import { ReportPreview } from '@/components/marketing/report-preview';
import { Reveal } from '@/components/marketing/reveal';
import { SectionHeading } from '@/components/marketing/section-heading';
import { Button } from '@/components/ui/button';
import { PRODUCT_NAME, PRODUCT_TAGLINE, CONTACT_EMAIL } from '@/lib/brand';
import { CATEGORIES, COMPUTED_CHECKS, DIMENSIONS, type CategoryId } from '@/lib/rubric';

export const metadata: Metadata = {
  title: { absolute: `${PRODUCT_NAME}: ${PRODUCT_TAGLINE}` },
  description:
    'See how candidates work with coding agents, from real coding-agent sessions they choose to share. For pre-screening and hiring decisions.',
};

const DEMO_MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`${PRODUCT_NAME} demo`)}`;

const STEPS = [
  {
    icon: Mail,
    title: 'You send invites',
    body: 'Give us a list of candidate emails. Each person gets an invite code and a link to a page that explains what to do.',
  },
  {
    icon: ListChecks,
    title: 'They pick sessions to share',
    body: 'The candidate picks the coding agent they use, installs one plugin and chooses which past sessions to share. Nothing is shared unless they pick it.',
  },
  {
    icon: FileChartColumn,
    title: 'You get a report',
    body: 'We clean each session, score how the candidate worked and send you the analysis, with questions to ask next.',
  },
];

const categoryNames = Object.values(CATEGORIES)
  .map((c) => c.name.toLowerCase())
  .join(', ')
  .replace(/, ([^,]*)$/, ' and $1');

const REPORT_PARTS = [
  { title: 'Overall score', body: `A weighted score out of 5 across ${DIMENSIONS.length} dimensions.` },
  { title: 'Score per dimension', body: `Grouped into ${categoryNames}.` },
  { title: 'Follow-up questions', body: 'Things to ask in the interview, based on what the sessions show.' },
  { title: 'Security flags', body: 'Whether secrets ended up in prompts or commands, and whether work left the project folder. Secrets only ever appear masked.' },
];

const FAQ: FaqItem[] = [
  {
    question: 'What does the candidate have to do?',
    answer:
      'Open the link in their invite email, pick the coding agent they use, install one plugin with their invite code, start a new session, run one command and pick the sessions to share. There is no task to complete and nothing extra to write.',
  },
  {
    question: 'Can a candidate game it?',
    answer:
      'They choose which sessions to share, and that is on purpose. We look at patterns across real work: how they describe a problem, whether they question the agent, whether they run the tests. Habits like these repeat across sessions and are hard to put on for a single one.',
  },
  {
    question: 'Which tools do you support?',
    answer: 'Claude Code today. Codex CLI, Cursor, Gemini CLI and GitHub Copilot are coming soon.',
  },
  {
    question: 'Do you see our candidates’ code?',
    answer:
      'Shared sessions can include code the agent read or wrote. We keep a cleaned copy so it can be scored, with secrets and usernames removed first. Recruiters don’t see that code or the prompts. You see the analysis.',
  },
  {
    question: 'What is removed before anything is saved?',
    answer:
      'Secrets such as API keys, passwords, tokens and private keys, and personal details like usernames. If a session can’t be cleaned safely, it is refused and discarded.',
  },
  {
    question: 'How long do you keep data?',
    answer:
      'Raw transcripts are never stored. Cleaned sessions are kept for a set retention period after the candidate submits, then deleted.',
  },
  {
    question: 'Can you run the interview too?',
    answer:
      'We can hold a short first interview with each candidate, built from their own sessions, and add their answers to the report. Ask us about it when you book a demo.',
  },
  {
    question: 'Is this for pre-screening or for hiring decisions?',
    answer:
      'Both. Use it to choose who to bring to interview, or as one input to a final decision alongside your interviews. The follow-up questions help you dig into the weak spots in person.',
  },
];

export default function LandingPage() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <WhatYouGet />
      <NextSteps />
      <WhatWeMeasure />
      <Privacy />
      <Faq />
      <Contact />
    </>
  );
}

function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:56px_56px] opacity-50 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)]"
      />
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 pt-16 pb-20 sm:px-6 sm:pt-24 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:pb-28">
        <Reveal>
          <h1 id="hero-title" className="text-[2.6rem] leading-[1.02] font-semibold tracking-[-0.035em] text-balance sm:text-6xl lg:text-[4.25rem]">
            See how candidates really work with coding agents.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-pretty text-muted-foreground">
            Candidates share past sessions from their coding agent, picked by them. You get a report on how they frame problems, question the agent and
            check their work. Use it to decide who to interview, or who to hire.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="h-11 px-5 text-[15px]">
              <Link href={DEMO_HREF}>
                Book a demo
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 px-5 text-[15px]">
              <Link href="#how-it-works">How it works</Link>
            </Button>
          </div>
          <p className="mt-6 text-sm text-muted-foreground">No take-home test. Candidates share work they have already done.</p>
        </Reveal>
        <Reveal delay={0.1}>
          <HeroReportCard />
        </Reveal>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-16 border-t">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <SectionHeading id="how-title" eyebrow="How it works" title="Three steps. No tests to write or grade." />
        </Reveal>
        <ol className="mt-12 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <Reveal delay={i * 0.08} className="h-full">
                <div className="group h-full rounded-2xl border bg-card p-6 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_16px_32px_-20px_rgb(0_0_0/0.25)]">
                  <div className="flex items-center justify-between">
                    <span className="grid size-10 place-items-center rounded-xl border bg-background">
                      <step.icon aria-hidden className="size-[18px]" />
                    </span>
                    <span className="text-sm text-muted-foreground">Step {i + 1}</span>
                  </div>
                  <h3 className="mt-6 text-lg font-semibold tracking-tight">{step.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-pretty text-muted-foreground">{step.body}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function WhatYouGet() {
  return (
    <section id="report" aria-labelledby="report-title" className="scroll-mt-16 border-t bg-muted/30">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <Reveal>
          <SectionHeading
            id="report-title"
            eyebrow="What you get"
            title="A report you can act on."
            lead="One report per candidate, covering every session they shared."
          />
          <dl className="mt-10 space-y-6">
            {REPORT_PARTS.map((part) => (
              <div key={part.title} className="border-l pl-4">
                <dt className="font-medium">{part.title}</dt>
                <dd className="mt-1 text-[15px] text-pretty text-muted-foreground">{part.body}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-10 flex items-start gap-3 rounded-xl border bg-background p-4 text-[15px]">
            <EyeOff aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              <strong className="font-medium">Recruiters see the analysis, not the prompts.</strong>{' '}
              <span className="text-muted-foreground">What the candidate typed stays out of the report.</span>
            </span>
          </p>
        </Reveal>
        <Reveal delay={0.1}>
          <ReportPreview />
        </Reveal>
      </div>
    </section>
  );
}

// Example questions from a report, each pointing at the session it came from. Made up.
const NEXT_ROUND_QUESTIONS = [
  { text: 'You found the cause of the timeout bug. Walk me through how you narrowed it down.', source: 'Session 2 · strong root-cause work' },
  { text: 'Tests ran only at the end of each change. How would you check a fix for a flaky failure before merging?', source: 'Session 1 · verification' },
  { text: 'You kept the agent’s rewrite of the retry logic without reading it. What would you look for now?', source: 'Session 3 · understanding' },
];

// What happens after the report: questions for the next round, and a first interview run by us
// (offered while demand is tested, 2026-12-05; details are discussed on a demo call).
// Each half shows what the product produces, not a feature description.
function NextSteps() {
  return (
    <section id="next-steps" aria-labelledby="next-steps-title" className="scroll-mt-16 border-t">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <SectionHeading
            id="next-steps-title"
            eyebrow="After the report"
            title="Know what to ask next."
            lead="The report points at what to dig into, so the next round is about the candidate’s real work."
          />
        </Reveal>
        <Reveal className="mt-12">
          <div className="grid divide-y overflow-hidden rounded-2xl border bg-card md:grid-cols-2 md:divide-x md:divide-y-0">
            <div className="p-6 sm:p-8">
              <p className="text-sm text-muted-foreground">In every report</p>
              <h3 className="mt-1 text-lg font-semibold tracking-tight">Questions for the next round</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-pretty text-muted-foreground">
                Tied to moments in the candidate’s sessions: where they were strong, and where to push.
              </p>
              <ol className="mt-6 divide-y border-y">
                {NEXT_ROUND_QUESTIONS.map((q, i) => (
                  <li key={q.text} className="flex gap-4 py-4">
                    <span className="w-4 shrink-0 text-sm font-medium text-muted-foreground tabular-nums">{i + 1}</span>
                    <div>
                      <p className="text-sm text-pretty">{q.text}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{q.source}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="p-6 sm:p-8">
              <p className="text-sm text-muted-foreground">Before you meet them</p>
              <h3 className="mt-1 text-lg font-semibold tracking-tight">A first interview, run by us</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-pretty text-muted-foreground">
                We talk to each candidate about their own sessions and add what they said to the report, so you meet the right people
                already knowing where they stand.
              </p>
              <div className="mt-6 space-y-3" aria-label="Example from an interview">
                <div className="max-w-[88%] rounded-2xl rounded-tl-sm bg-muted px-4 py-3">
                  <p className="text-xs text-muted-foreground">Interviewer</p>
                  <p className="mt-1 text-sm text-pretty">In session 2 the agent suggested a longer timeout. You said no. Why?</p>
                </div>
                <div className="ml-auto max-w-[88%] rounded-2xl rounded-tr-sm border px-4 py-3">
                  <p className="text-xs text-muted-foreground">Candidate</p>
                  <p className="mt-1 text-sm text-pretty">
                    It would have hidden the bug. The window was in seconds and the clock in milliseconds, so I wanted a test at the boundary
                    first.
                  </p>
                </div>
                <p className="flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground">
                  <Check aria-hidden className="size-3.5 text-success" />
                  Summary added to the report
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const CHECK_TONES: Record<string, string> = {
  green: 'bg-success',
  amber: 'bg-warning',
  red: 'bg-danger',
  respected: 'bg-success',
  violated: 'bg-danger',
};

function WhatWeMeasure() {
  const categories = Object.entries(CATEGORIES) as [CategoryId, (typeof CATEGORIES)[CategoryId]][];
  return (
    <section id="what-we-measure" aria-labelledby="measure-title" className="scroll-mt-16 border-t">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <SectionHeading
            id="measure-title"
            eyebrow="What we measure"
            title={`${DIMENSIONS.length} dimensions of how someone works with an agent.`}
            lead="Each one is scored from 1 to 5 against written descriptions of weak, typical and strong work, across all the sessions a candidate shares."
          />
        </Reveal>

        <div className="mt-12 grid gap-4 md:grid-cols-2">
          {categories.map(([id, category], i) => (
            <Reveal key={id} delay={(i % 2) * 0.08} className="h-full">
              <article className="h-full rounded-2xl border bg-card p-6 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_16px_32px_-20px_rgb(0_0_0/0.25)]">
                <h3 className="text-lg font-semibold tracking-tight">{category.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{category.description}</p>
                <ul className="mt-5 divide-y border-t">
                  {DIMENSIONS.filter((d) => d.category === id).map((d) => (
                    <li key={d.id} className="py-3.5">
                      <p className="text-[15px] font-medium">{d.name}</p>
                      <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{d.measures}</p>
                    </li>
                  ))}
                </ul>
              </article>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-14">
          <h3 className="text-lg font-semibold tracking-tight">Two checks, measured directly</h3>
          <p className="mt-1 text-[15px] text-muted-foreground">These aren’t scores. We check them directly in the sessions the candidate shares.</p>
        </Reveal>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {COMPUTED_CHECKS.map((check, i) => (
            <Reveal key={check.id} delay={i * 0.08} className="h-full">
              <article className="h-full rounded-2xl border bg-card p-6 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_16px_32px_-20px_rgb(0_0_0/0.25)]">
                <h4 className="font-medium">{check.name}</h4>
                <p className="mt-1 text-sm text-pretty text-muted-foreground">{check.measures}</p>
                <ul className="mt-5 space-y-2">
                  {Object.entries(check.values).map(([key, label]) => (
                    <li key={key} className="flex items-center gap-2.5 text-sm">
                      <span aria-hidden className={`size-2 shrink-0 rounded-full ${CHECK_TONES[key] ?? 'bg-muted-foreground'}`} />
                      <span>{label}</span>
                    </li>
                  ))}
                </ul>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Privacy() {
  return (
    <section id="privacy" aria-labelledby="privacy-title" className="scroll-mt-16 border-t bg-muted/30">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <SectionHeading
            id="privacy-title"
            eyebrow="Privacy"
            title="Clear rules about what is kept."
            lead="Every session is cleaned before anything is saved. Here is what that means on each side."
          />
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-2">
          <Reveal className="h-full">
            <div className="h-full rounded-2xl border bg-card p-6 sm:p-8">
              <h3 className="text-lg font-semibold tracking-tight">For candidates</h3>
              <CheckList
                className="mt-6"
                items={[
                  'You choose which sessions to share. Nothing you don’t pick is uploaded.',
                  'Secrets (API keys, passwords, tokens, private keys) and personal details like usernames are removed before anything is saved.',
                  'Raw transcripts are never stored.',
                  'A session that can’t be cleaned safely is refused and discarded.',
                ]}
              />
            </div>
          </Reveal>
          <Reveal delay={0.08} className="h-full">
            <div className="h-full rounded-2xl border bg-card p-6 sm:p-8">
              <h3 className="text-lg font-semibold tracking-tight">For recruiters</h3>
              <CheckList
                className="mt-6"
                items={[
                  'You see the analysis: scores, the two checks and follow-up questions.',
                  'No prompts and no secrets. A secret that was found shows only as a masked preview.',
                  'Cleaned data is deleted after the retention period.',
                ]}
              />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-16 border-t">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <Reveal>
          <SectionHeading id="faq-title" eyebrow="FAQ" title="Questions we get asked." />
        </Reveal>
        <Reveal delay={0.08}>
          <FaqList items={FAQ} />
        </Reveal>
      </div>
    </section>
  );
}

function Contact() {
  return (
    <section id="contact" aria-labelledby="contact-title" className="scroll-mt-16 border-t">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl bg-foreground px-6 py-14 text-background sm:px-12 sm:py-20">
            <h2 id="contact-title" className="max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
              Try it on your next hiring round.
            </h2>
            <p className="mt-4 max-w-xl text-base text-pretty opacity-70 sm:text-lg">
              Tell us which roles you’re hiring for. We’ll walk you through a report and set up your first invites.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" variant="secondary" className="h-11 px-5 text-[15px]">
                <a href={DEMO_MAILTO}>
                  Book a demo
                  <ArrowRight data-icon="inline-end" />
                </a>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="h-11 px-5 text-[15px] text-background hover:bg-background/10 hover:text-background dark:hover:bg-background/10"
              >
                <Link href="/login">Sign in</Link>
              </Button>
            </div>
            <p className="mt-8 text-sm opacity-60">
              Or write to <a className="underline underline-offset-4" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
