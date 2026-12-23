import { ArrowRight, EyeOff, ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckList } from '@/components/marketing/check-list';
import { FaqList, type FaqItem } from '@/components/marketing/faq-list';
import { CompareTable } from '@/components/marketing/compare-table';
import { FullPath } from '@/components/marketing/full-path';
import { HeroReportCard } from '@/components/marketing/hero-report-card';
import { HeroRoleWord } from '@/components/marketing/hero-role-word';
import { HowItWorksSteps } from '@/components/marketing/how-it-works';
import { MeasureTiles } from '@/components/marketing/measure-tiles';
import { NextStepsPanel } from '@/components/marketing/next-steps-panel';
import { DEMO_HREF } from '@/components/marketing/nav-links';
import { ReportChatDemo } from '@/components/marketing/report-chat-demo';
import { ReportPreview } from '@/components/marketing/report-preview';
import { Reveal } from '@/components/marketing/reveal';
import { RubricEditor } from '@/components/marketing/rubric-editor';
import { SandboxRound } from '@/components/marketing/sandbox-round';
import { SectionHeading } from '@/components/marketing/section-heading';
import { TeamView } from '@/components/marketing/team-view';
import { Button } from '@/components/ui/button';
import { PRODUCT_NAME, PRODUCT_TAGLINE, CONTACT_EMAIL, LINKEDIN_URL } from '@/lib/brand';
import { CATEGORIES, COMPUTED_CHECKS, DIMENSIONS } from '@/lib/rubric';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: { absolute: `${PRODUCT_NAME}: ${PRODUCT_TAGLINE}` },
  description:
    'See how candidates work with AI, from real sessions they choose to share. Scored on your rubric, with live rounds and AI interviews built from their work.',
};

// The page's solid panels (the contact panel, the band under the full path): black in light mode; in dark mode a
// raised panel a step lighter than the page, with a hairline edge and a faint top highlight, instead of a white slab.
const DARK_PANEL =
  'bg-foreground text-background dark:bg-card dark:text-foreground dark:shadow-[inset_0_1px_0_0_var(--border)] dark:ring-1 dark:ring-border';

const DEMO_MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`${PRODUCT_NAME} demo`)}`;

const categoryNames = Object.values(CATEGORIES)
  .map((c) => c.name.toLowerCase())
  .join(', ')
  .replace(/, ([^,]*)$/, ' and $1');

const REPORT_PARTS = [
  { title: 'Overall score', body: 'Out of 5, weighted across the dimensions you chose for the opening.' },
  { title: 'A remark on every score', body: `What the candidate actually did, in two or three lines. Dimensions are grouped into ${categoryNames}.` },
  { title: 'Evidence', body: 'Each judgement points to the session and the turn it came from.' },
  { title: 'Two direct checks', body: 'Whether secrets ended up in prompts or commands, and whether work left the project folder. Secrets only ever appear masked.' },
  { title: 'Questions for the next round', body: 'Things to ask, based on what the sessions show.' },
  { title: 'Ask about this candidate', body: 'Ask the report anything, like “Any red flags?”, and get a short answer drawn from it.' },
];

const FAQ: FaqItem[] = [
  {
    question: 'What does the candidate have to do?',
    answer:
      'Click the link on your careers page, enter their name and email and use the invite code we send them to install one plugin for their AI agent. Then they run one command and pick the past sessions to share. There is no task to complete at this stage, and nothing extra to write.',
  },
  {
    question: 'Can a candidate game it?',
    answer:
      'They choose which sessions to share, and that is on purpose. We look at patterns across real work: how they describe a problem, whether they question the agent, whether they run the tests. Habits like these repeat across sessions and are hard to put on for a single one.',
  },
  {
    question: 'Which roles does it work for?',
    answer:
      'Any role where people do real work with an AI agent: engineering, product, design, finance, data and operations. Pick the dimensions that fit the role, weight them, and add your own.',
  },
  {
    question: 'Can we change what is scored?',
    answer:
      'Yes. Each opening has its own rubric. Change the weights, drop dimensions that don’t apply, or write up to 50 of your own, each with a description of what good looks like. Reports already written keep the rubric they were scored with.',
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
    question: 'What comes after the report?',
    answer:
      'Whatever steps your team uses. Inplu reviews the resume and portfolio alongside the sessions they shared. Candidates can do a take-home task in a sandbox on their own computer. Your interviewers can run a live working round, or an AI interview can ask about their sessions, both built from the report. Then you decide, and the hiring record carries into onboarding. You choose the steps and their order.',
  },
  {
    question: 'How does the take-home work?',
    answer:
      'If you add a take-home task, candidates start it with one command and it opens in a sandbox on their own computer, with the task files and an AI agent inside. They have up to a week. Nothing they or the agent run can reach the rest of their computer, and only what happens inside the sandbox is recorded. When they submit, the record goes into the report and the sandbox is removed.',
  },
  {
    question: 'Can you run the interview too?',
    answer:
      'Yes. An AI interview asks each candidate about their own sessions and adds the answers to the report. Live working rounds are built from the same analysis, for your interviewers to run.',
  },
  {
    question: 'Is this for pre-screening or for hiring decisions?',
    answer:
      'Both. Use it to choose who to bring to interview, or as one input to a final decision alongside your interviews. The questions for the next round help you dig into the weak spots in person.',
  },
];

export default function LandingPage() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <WhatYouGet />
      <WhatWeMeasure />
      <Rubrics />
      <TheFullPath />
      <Sandbox />
      <NextSteps />
      <TeamSection />
      <Privacy />
      <WhyInplu />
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
          {/* Three lines, the middle one the changing role, so the headline keeps its shape as the word changes.
              Sizes are measured so each line fits its column at every width from 320 px (the longest role is
              "product manager"); the no-break space keeps "AI." from ever sitting alone. */}
          <h1
            id="hero-title"
            className="text-[2rem] leading-[1.04] font-semibold tracking-[-0.035em] min-[360px]:text-[2.25rem] sm:text-6xl lg:text-5xl xl:text-[3.6rem]"
          >
            <span className="sr-only">See how candidates really work with AI.</span>
            <span aria-hidden>
              <span className="block">See how your next</span>
              <HeroRoleWord />
              <span className="block">really works with&nbsp;AI.</span>
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-balance text-muted-foreground">
            Candidates share past sessions from their AI agent, picked by them. You get a report on how they frame problems, question the agent and
            check their work, then build live rounds and AI interviews&nbsp;from&nbsp;it.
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
          <p className="mt-6 text-sm text-balance text-muted-foreground">No take-home test to get started. For engineering, product, design, finance, data and operations.</p>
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
          <SectionHeading
            id="how-title"
            title="Four steps. No tests to write or grade."
            lead="From your careers page to the next round, using work candidates have already done."
          />
        </Reveal>
        <HowItWorksSteps />
      </div>
    </section>
  );
}

function WhatYouGet() {
  return (
    <section id="report" aria-labelledby="report-title" className="scroll-mt-16 border-t bg-muted/30">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1fr_1.15fr] lg:max-[1099px]:grid-cols-[1fr_1.05fr] lg:gap-16">
        {/* The chat demo shows the last part, "Ask about this candidate", and the note sits under the example
            report, so the two columns end level (measured: within 15 px from 1100 px wide; below that the report
            gets a little less room, which keeps them within 15 px at 1024). */}
        <Reveal>
          <SectionHeading
            id="report-title"
            title="A report you can act on."
            lead="One report per candidate, covering every session they shared."
          />
          <dl className="mt-10 space-y-6">
            {REPORT_PARTS.map((part, i) => (
              <div key={part.title} className="border-l pl-4">
                <dt className="font-medium">{part.title}</dt>
                <dd className="mt-1 text-[15px] text-balance text-muted-foreground">
                  {part.body}
                  {/* The chat sets its own text styles; it only takes its place from the description. */}
                  {i === REPORT_PARTS.length - 1 && <ReportChatDemo className="mt-4 text-foreground [text-wrap:wrap]" />}
                </dd>
              </div>
            ))}
          </dl>
        </Reveal>
        <Reveal delay={0.1}>
          <ReportPreview />
          <p className="mt-6 flex items-start gap-3 rounded-xl border bg-background p-4 text-[15px]">
            <EyeOff aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              <strong className="font-medium">Recruiters see the analysis, not the prompts.</strong>{' '}
              <span className="text-muted-foreground">What the candidate typed stays out of the report.</span>
            </span>
          </p>
        </Reveal>
      </div>
    </section>
  );
}

// What happens after the report: questions for the next round, and the AI interview, which asks each candidate
// about their own sessions and adds their answers to the report.
// Each half shows what the product produces, not a feature description (components/marketing/next-steps-panel.tsx).
function NextSteps() {
  return (
    <section id="next-steps" aria-labelledby="next-steps-title" className="scroll-mt-16 border-t">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <SectionHeading
            id="next-steps-title"
            title="Know what to ask next."
            lead="The report points at what to dig into, so live rounds and AI interviews are about the candidate’s real work."
          />
        </Reveal>
        <div className="mt-12">
          <NextStepsPanel />
        </div>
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
  return (
    <section id="what-we-measure" aria-labelledby="measure-title" className="scroll-mt-16 border-t">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <SectionHeading
            id="measure-title"
            title={`${DIMENSIONS.length} dimensions of how someone works with an agent.`}
            lead="Each one is scored from 1 to 5 against written descriptions of weak, typical and strong work, across all the sessions a candidate shares."
          />
        </Reveal>

        <MeasureTiles />

        <Reveal className="mt-14">
          <h3 className="text-lg font-semibold tracking-tight">Two checks, measured directly</h3>
          <p className="mt-1 text-[15px] text-balance text-muted-foreground">These aren’t scores. We check them directly in the sessions the candidate shares.</p>
        </Reveal>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {COMPUTED_CHECKS.map((check, i) => (
            <Reveal key={check.id} delay={i * 0.08} className="h-full">
              {/* Built like the category cards above. The results share the space under the header, so a check
                  with two results ends level with one that has three. */}
              <article className="flex h-full flex-col overflow-hidden rounded-2xl border bg-card transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_16px_32px_-20px_rgb(0_0_0/0.25)]">
                <div className="border-b bg-muted/40 px-4 py-4 sm:px-6 sm:py-5">
                  <h4 className="text-lg font-semibold tracking-tight">{check.name}</h4>
                  <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{check.measures}</p>
                </div>
                <ul className="flex flex-1 flex-col divide-y">
                  {Object.entries(check.values).map(([key, label]) => (
                    <li key={key} className="flex flex-1 items-center gap-2.5 px-4 py-3 text-sm sm:px-6">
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

const RUBRIC_POINTS = [
  { title: `${DIMENSIONS.length} dimensions to start from`, body: `Grouped into ${categoryNames}, each with written examples of weak, typical and strong work.` },
  { title: 'Change what doesn’t fit', body: 'Raise or lower the weights, drop what doesn’t apply, or write up to 50 of your own, saying what good looks like.' },
  { title: 'Past reports stay as they were', body: 'Each opening keeps its own copy of the rubric, so editing it later never changes a report already written.' },
];

function Rubrics() {
  return (
    <section id="rubrics" aria-labelledby="rubrics-title" className="scroll-mt-16 border-t bg-muted/30">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <Reveal>
          <SectionHeading
            id="rubrics-title"
            title="Fit the rubric to the role."
            lead="Product managers, designers and analysts work with AI too. Score each opening on what matters for it."
          />
          <dl className="mt-10 space-y-6">
            {RUBRIC_POINTS.map((point) => (
              <div key={point.title} className="border-l pl-4">
                <dt className="font-medium">{point.title}</dt>
                <dd className="mt-1 text-[15px] text-balance text-muted-foreground">{point.body}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
        {/* min-w-0: the role chips' row scrolls inside this column on phones instead of widening it. */}
        <Reveal delay={0.1} className="min-w-0">
          <RubricEditor />
        </Reveal>
      </div>
    </section>
  );
}

function TheFullPath() {
  return (
    <section id="full-path" aria-labelledby="full-path-title" className="scroll-mt-16 border-t">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <SectionHeading
            id="full-path-title"
            title="From first screen to first day."
            lead="The report is the start. Run the rest of the process here too, with the steps your team uses, in the order it uses them."
          />
        </Reveal>
        <div className="mt-12">
          <FullPath />
        </div>
        <Reveal className="mt-6">
          <p className={cn(DARK_PANEL, 'rounded-2xl px-6 py-5 text-[15px] text-pretty sm:px-8')}>
            <strong className="font-medium">Use a live round, an AI interview, or both.</strong>{' '}
            <span className="opacity-70">Each one starts from what the report found in their sessions, so the questions are about work they really did.</span>
          </p>
        </Reveal>
      </div>
    </section>
  );
}

function Sandbox() {
  return (
    <section id="sandbox" aria-labelledby="sandbox-title" className="scroll-mt-16 border-t bg-muted/30">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <SectionHeading
            id="sandbox-title"
            title="Take-home tasks run in a sandbox."
            lead="Candidates work on the task in a sandbox on their own computer, for up to a week. Nothing they or the agent run can reach the rest of the computer, and your team can follow every step inside it."
          />
        </Reveal>
        <div className="mt-12">
          <SandboxRound />
        </div>
        <Reveal className="mt-6">
          <p className="flex items-start gap-3 rounded-xl border bg-background p-4 text-[15px]">
            <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              <strong className="font-medium">Only the sandbox is recorded.</strong>{' '}
              <span className="text-muted-foreground">
                Candidates are told before they start, and the sandbox shows it the whole time. Nothing else on their computer is looked at, and the
                report never quotes what they write to the agent.
              </span>
            </span>
          </p>
        </Reveal>
      </div>
    </section>
  );
}

// What each role on an opening's panel can do (AGENTS.md, "Team roles"), in similar lengths so the cards match.
const PANEL_ROLES = [
  { role: 'Viewer', body: 'Sees the opening’s candidates and reports' },
  { role: 'Editor', body: 'Invites, resends, revokes, retries and decides' },
  { role: 'Admin', body: 'Chooses the panel, closes or deletes the opening' },
  { role: 'Owner', body: 'Created the opening and can do everything' },
];

function TeamSection() {
  return (
    <section id="team" aria-labelledby="team-title" className="scroll-mt-16 border-t bg-muted/30">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <SectionHeading
            id="team-title"
            title="Candidates, invites and your panel in one place."
            lead="Follow every candidate from invite to decision, invite a whole list at once, and see what happened and who did it."
          />
        </Reveal>
        <Reveal className="mt-12">
          <TeamView />
        </Reveal>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PANEL_ROLES.map((r, i) => (
            <Reveal key={r.role} delay={i * 0.06} className="h-full">
              <div className="h-full rounded-xl border bg-card px-4 py-3.5">
                <p className="text-sm font-medium">{r.role}</p>
                <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{r.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal className="mt-6">
          <p className="text-[15px] text-pretty text-muted-foreground">
            Each opening has its own panel, set by an admin. The activity log shows who did what and when, from the first invite to the decision.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

function WhyInplu() {
  return (
    <section id="why" aria-labelledby="why-title" className="scroll-mt-16 border-t bg-muted/30">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <SectionHeading
            id="why-title"
            title="Real work, not a rehearsed interview chat."
            lead="Answers in an interview can be practised. Everyday sessions show the habits someone really has with AI."
          />
        </Reveal>
        <div className="mt-12">
          <CompareTable />
        </div>
      </div>
    </section>
  );
}

function Privacy() {
  return (
    <section id="privacy" aria-labelledby="privacy-title" className="scroll-mt-16 border-t">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <SectionHeading
            id="privacy-title"
            title="Clear rules about what is kept."
            lead="Every session is cleaned before anything is saved. Here is what that means on each side."
          />
        </Reveal>
        {/* Side by side from lg; below that the cards stack, as at md their lists would end two lines apart. */}
        <div className="mt-12 grid gap-4 lg:grid-cols-2">
          <Reveal className="h-full">
            <div className="h-full rounded-2xl border bg-card p-6 sm:p-8">
              <h3 className="text-lg font-semibold tracking-tight">For candidates</h3>
              <CheckList
                className="mt-6"
                items={[
                  'You choose which sessions to share. Nothing you don’t pick\u00a0is\u00a0uploaded.',
                  'Secrets (API keys, passwords, tokens, private keys) and personal details like usernames are removed before anything is saved.',
                  'Personal details are screened by our own model before any outside model analyses\u00a0a\u00a0session.',
                  'Raw transcripts are never stored.',
                  'A session that can’t be cleaned safely is refused and discarded.',
                  'If there is a take-home, you work on it in a sandbox on your computer. It can’t reach your files, passwords or accounts, only what happens inside it is recorded, and it is removed when\u00a0you\u00a0submit.',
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
                  'You see the analysis: scores and remarks, the two checks, questions for the next round and answers from the report chat.',
                  'Prompts and raw transcripts stay out of the report. A secret that was found shows only as a\u00a0masked\u00a0preview.',
                  'The report chat answers from the report only, never from the candidate’s prompts.',
                  'For a take-home, you get the step log from the sandbox and nothing from the rest of the candidate’s computer.',
                  'Only the panel an admin sets for an opening can see its candidates and reports, and every action is logged with\u00a0who\u00a0did\u00a0it.',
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
        {/* On desktop the heading stays in view beside the questions. */}
        <Reveal className="lg:sticky lg:top-24 lg:self-start">
          <SectionHeading
            id="faq-title"
            title="Questions we get asked."
            lead={
              <>
                Not answered here? Write to{' '}
                <a className="text-foreground underline underline-offset-4" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>{' '}
                and we’ll get back to you.
              </>
            }
          />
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
          <div className={cn(DARK_PANEL, 'relative overflow-hidden rounded-3xl px-6 py-14 sm:px-12 sm:py-20')}>
            <h2 id="contact-title" className="max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
              Try it on your next hiring round.
            </h2>
            <p className="mt-4 max-w-xl text-base text-pretty opacity-70 sm:text-lg">
              Tell us which roles you’re hiring for. We’ll walk you through a report, then set up the opening, its rubric and your first invites.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" variant="secondary" className="h-11 px-5 text-[15px] dark:bg-foreground dark:text-background dark:hover:bg-foreground/90">
                <a href={DEMO_MAILTO}>
                  Book a demo
                  <ArrowRight data-icon="inline-end" />
                </a>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="h-11 px-5 text-[15px] text-background hover:bg-background/10 hover:text-background dark:text-foreground dark:hover:bg-foreground/10 dark:hover:text-foreground"
              >
                <Link href="/login">Sign in</Link>
              </Button>
            </div>
            <p className="mt-8 text-sm text-balance opacity-60">
              Or write to <a className="underline underline-offset-4" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>, or find us on{' '}
              <a className="underline underline-offset-4" href={LINKEDIN_URL} target="_blank" rel="noreferrer">
                LinkedIn
              </a>
              .
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
