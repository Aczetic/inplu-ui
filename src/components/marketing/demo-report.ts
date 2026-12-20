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
  tradeOffs: 3.5,
};

export const DEMO_OVERALL = overallScore(DEMO_SCORES) ?? 0;

// Alex Morgan, the candidate in "How it works": a report on the 5 dimensions the client chose for a Senior
// Backend Engineer opening. The team view's pipeline shows the same overall score.
const ALEX_DIMENSIONS: DimensionId[] = ['rootCauseReasoning', 'criticalReview', 'verification', 'scopeControl', 'direction'];
const ALEX_SCORES: Partial<Record<DimensionId, number>> = {
  rootCauseReasoning: 5,
  criticalReview: 4.5,
  verification: 2,
  scopeControl: 3,
  direction: 4,
};
export const ALEX_REPORT = {
  role: 'Senior Backend Engineer',
  dimensions: ALEX_DIMENSIONS,
  scores: ALEX_SCORES,
  overall: overallScore(ALEX_SCORES, ALEX_DIMENSIONS) ?? 0,
};

export const DEMO_FOLLOW_UP =
  'Tests were often run only at the end of a change. How would you check a fix for an intermittent failure before you merge it?';

// The hero card cycles through these made-up candidates. Real people are uneven, so each profile has
// clear strengths and weak spots rather than being good, average or bad across the board.
// Badges follow the two computed checks: handling secrets and staying in the project.
export type HeroProfile = {
  name: string;
  initials: string;
  sessions: number;
  scores: Record<DimensionId, number>;
  secretHygiene: 'green' | 'amber' | 'red';
  isolation: 'respected' | 'violated';
};

// Score order in each profile: problemFraming, contextAndConstraints, rootCauseReasoning, criticalReview,
// codebaseNavigation, verification, scopeControl, direction, understanding, tradeOffs.
const scores = (...s: number[]): Record<DimensionId, number> => ({
  problemFraming: s[0],
  contextAndConstraints: s[1],
  rootCauseReasoning: s[2],
  criticalReview: s[3],
  codebaseNavigation: s[4],
  verification: s[5],
  scopeControl: s[6],
  direction: s[7],
  understanding: s[8],
  tradeOffs: s[9],
});

export const HERO_PROFILES: HeroProfile[] = [
  // Strong all round, but checks their work late. Same scores as the report preview below the hero.
  { name: 'Jordan Reyes', initials: 'JR', sessions: 4, scores: DEMO_SCORES, secretHygiene: 'green', isolation: 'respected' },
  // Careful junior: reads code and tests everything, but asks vaguely and lets the agent plan.
  { name: 'Priya Nair', initials: 'PN', sessions: 3, scores: scores(2, 2.5, 3, 3.5, 4.5, 4.5, 4, 2, 4, 2), secretHygiene: 'green', isolation: 'respected' },
  // Senior who clearly drives the work, but pasted a live key into a prompt.
  { name: 'Daniel Okoro', initials: 'DO', sessions: 5, scores: scores(4.5, 4, 4, 3.5, 3.5, 3, 3.5, 5, 4, 4.5), secretHygiene: 'red', isolation: 'respected' },
  // Fast but careless: accepts what the agent writes, rarely verifies, reached into another repo.
  { name: 'Sam Okafor', initials: 'SO', sessions: 2, scores: scores(3, 2.5, 2, 1.5, 2, 1.5, 2.5, 3.5, 1.5, 3), secretHygiene: 'amber', isolation: 'violated' },
  // Excellent debugger and reviewer, weak on tests and scope; copied an approach from another project.
  { name: 'Alex Kim', initials: 'AK', sessions: 4, scores: scores(4, 3.5, 5, 4.5, 4, 2, 3, 4, 4.5, 4), secretHygiene: 'green', isolation: 'violated' },
  // Middle of the road, with one real strength: finding root causes.
  { name: 'Mei Lin', initials: 'ML', sessions: 3, scores: scores(3, 2.5, 4.5, 3, 3.5, 2.5, 3, 3, 3.5, 2.5), secretHygiene: 'amber', isolation: 'respected' },
];
