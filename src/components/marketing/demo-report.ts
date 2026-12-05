// Made-up example scores for the product visuals on the landing page. Not real candidate data.
import { type DimensionId, overallScore } from '@/lib/rubric';

export const DEMO_SCORES: Record<DimensionId, number> = {
  problemFraming: 4,
  contextAndConstraints: 3.5,
  rootCauseReasoning: 4.5,
  criticalReview: 4,
  codebaseNavigation: 4.5,
  verification: 3,
  scopeControl: 4,
  direction: 4.5,
  understanding: 4,
};

export const DEMO_OVERALL = overallScore(DEMO_SCORES) ?? 0;

export const DEMO_FOLLOW_UP =
  'Tests were often run only at the end of a change. How would you check a fix for an intermittent failure before you merge it?';

// The hero card cycles through these made-up candidates, strong and weak, so visitors see what both
// kinds of report look like. Badges follow the computed checks: secret hygiene and isolation.
export type HeroProfile = {
  name: string;
  initials: string;
  sessions: number;
  scores: Record<DimensionId, number>;
  secretHygiene: 'green' | 'amber' | 'red';
  isolation: 'respected' | 'violated';
};

export const HERO_PROFILES: HeroProfile[] = [
  {
    name: 'Jordan Reyes',
    initials: 'JR',
    sessions: 4,
    scores: DEMO_SCORES,
    secretHygiene: 'green',
    isolation: 'respected',
  },
  {
    name: 'Sam Okafor',
    initials: 'SO',
    sessions: 2,
    scores: {
      problemFraming: 1.5,
      contextAndConstraints: 2,
      rootCauseReasoning: 1.5,
      criticalReview: 1,
      codebaseNavigation: 2.5,
      verification: 1.5,
      scopeControl: 2,
      direction: 1.5,
      understanding: 1.5,
    },
    secretHygiene: 'red',
    isolation: 'violated',
  },
  {
    name: 'Mei Lin',
    initials: 'ML',
    sessions: 3,
    scores: {
      problemFraming: 3.5,
      contextAndConstraints: 3,
      rootCauseReasoning: 3,
      criticalReview: 2.5,
      codebaseNavigation: 3.5,
      verification: 3,
      scopeControl: 3.5,
      direction: 3,
      understanding: 3,
    },
    secretHygiene: 'amber',
    isolation: 'respected',
  },
  {
    name: 'Alex Kim',
    initials: 'AK',
    sessions: 5,
    scores: {
      problemFraming: 4.5,
      contextAndConstraints: 4,
      rootCauseReasoning: 5,
      criticalReview: 4.5,
      codebaseNavigation: 4,
      verification: 2,
      scopeControl: 2.5,
      direction: 4,
      understanding: 4.5,
    },
    secretHygiene: 'green',
    isolation: 'violated',
  },
];
