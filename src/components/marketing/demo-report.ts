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
};

export const DEMO_OVERALL = overallScore(DEMO_SCORES) ?? 0;

export const DEMO_FOLLOW_UP =
  'Tests were often run only at the end of a change. How would you check a fix for an intermittent failure before you merge it?';
