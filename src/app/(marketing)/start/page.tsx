// /start, two ways in:
// - /start (or /start?code=…, from the invite email): the candidate picks the coding agent they use and goes
//   to its guide; the invite code travels along in the link. The list lives in PLATFORMS (src/lib/brand.ts).
// - /start?c=<campaign id>, the careers-page link a company puts on its site: the campaign's company, role
//   and text (from our data, never the URL), then an email form; the backend emails the invite code
//   (eval-backend docs/ACCOUNTS.md, "Candidate invite emails and the careers-page link").
// Reading ?c= makes the body render per request, so it sits in Suspense behind a skeleton.
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CampaignStart } from '@/components/marketing/campaign-start';
import { PlatformPicker } from '@/components/marketing/platform-picker';
import { Reveal } from '@/components/marketing/reveal';
import { Skeleton } from '@/components/ui/skeleton';
import { PRODUCT_NAME } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Share your coding sessions',
  description: `Choose the coding agent you use and share past sessions with ${PRODUCT_NAME}.`,
  robots: { index: false },
};

export default function StartPage({ searchParams }: PageProps<'/start'>) {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-14 pb-24 sm:px-6 sm:pt-20">
      <p className="text-base font-medium text-muted-foreground">For candidates</p>
      <Suspense fallback={<StartSkeleton />}>
        <StartBody searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function StartBody({ searchParams }: { searchParams: PageProps<'/start'>['searchParams'] }) {
  const c = (await searchParams).c;
  const campaignId = typeof c === 'string' ? c.trim() : '';
  // key: a different campaign in the URL starts fresh.
  if (campaignId) return <CampaignStart key={campaignId} campaignId={campaignId} />;

  return (
    <>
      <Reveal>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] text-balance sm:text-5xl">Share how you work with coding agents.</h1>
        <p className="mt-5 text-lg text-pretty text-muted-foreground">
          A hiring team invited you to share a few of your past coding-agent sessions. They’ll see an analysis of how you work, not your
          prompts. Start by choosing the tool you use.
        </p>
      </Reveal>
      <PlatformPicker className="mt-12" />
    </>
  );
}

function StartSkeleton() {
  return (
    <div aria-hidden>
      <Skeleton className="mt-4 h-11 w-4/5 sm:h-14" />
      <Skeleton className="mt-6 h-5 w-full" />
      <Skeleton className="mt-2 h-5 w-2/3" />
      <Skeleton className="mt-12 h-28 w-full rounded-2xl" />
    </div>
  );
}
