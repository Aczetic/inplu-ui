import type { RubricEntry } from './types';

// The scoring rubric, as data. Every page reads dimensions from here, so the rubric can change
// (dimensions added, renamed, reweighted) without touching UI code. Draft v2; the backend rubric is
// aligned to this in milestone 6.

export type DimensionId =
  | 'problemFraming'
  | 'contextAndConstraints'
  | 'rootCauseReasoning'
  | 'criticalReview'
  | 'tradeOffs'
  | 'codebaseNavigation'
  | 'verification'
  | 'scopeControl'
  | 'direction'
  | 'understanding';

export type CategoryId = 'specification' | 'reasoning' | 'workflow' | 'ownership';

export type Dimension = {
  id: DimensionId;
  name: string;
  category: CategoryId;
  measures: string; // one sentence: what this looks at
  weight: number; // relative weight in the overall score
  anchors: { 1: string; 3: string; 5: string };
};

export const RUBRIC_VERSION = 'v2-draft';

export const CATEGORIES: Record<CategoryId, { name: string; description: string }> = {
  specification: { name: 'Specification', description: 'How clearly the work is asked for' },
  reasoning: { name: 'Reasoning', description: 'How problems are understood and judged' },
  workflow: { name: 'Workflow', description: 'How the work moves from change to working result' },
  ownership: { name: 'Ownership', description: 'Who is really driving the work' },
};

export const DIMENSIONS: Dimension[] = [
  {
    id: 'problemFraming',
    name: 'Problem framing',
    category: 'specification',
    measures: 'Says what needs to happen and how to tell when it is done.',
    weight: 1,
    anchors: {
      1: '"Fix it" or "make it work", with no goal or finish line.',
      3: 'Names the feature or bug and the goal; rarely says what done looks like.',
      5: 'States the goal, the expected behaviour and how to check it before work starts.',
    },
  },
  {
    id: 'contextAndConstraints',
    name: 'Context and constraints',
    category: 'specification',
    measures: 'Gives the agent the files, limits and conventions it needs.',
    weight: 1,
    anchors: {
      1: 'Leaves the agent to guess where things are and what must not change.',
      3: 'Points at the right area; constraints come up only after a wrong turn.',
      5: 'Names the relevant files, what must stay stable and the conventions to follow, up front.',
    },
  },
  {
    id: 'rootCauseReasoning',
    name: 'Root-cause reasoning',
    category: 'reasoning',
    measures: 'Finds why something breaks instead of pushing for any change that hides it.',
    weight: 1.5,
    anchors: {
      1: 'Repeats "still broken, try again"; never states a cause.',
      3: 'Sometimes names the failing area; accepts the first explanation offered.',
      5: 'Forms a hypothesis, checks it, names the actual cause and asks for a test that proves it.',
    },
  },
  {
    id: 'criticalReview',
    name: 'Critical review',
    category: 'reasoning',
    measures: 'Reads what the agent produced and pushes back when it is wrong.',
    weight: 1.5,
    anchors: {
      1: 'Accepts every change without looking at it.',
      3: 'Questions some changes; misses a wrong one now and then.',
      5: 'Catches wrong assumptions and unnecessary changes, and says why before moving on.',
    },
  },
  {
    id: 'tradeOffs',
    name: 'Trade-off judgement',
    category: 'reasoning',
    measures: 'Weighs the options and their costs before choosing an approach.',
    weight: 1,
    anchors: {
      1: 'Takes the first approach offered, without asking what else would work.',
      3: 'Sometimes compares options; rarely says what the chosen one costs.',
      5: 'Names the alternatives and their costs (speed, upkeep, risk) and chooses on purpose.',
    },
  },
  {
    id: 'codebaseNavigation',
    name: 'Codebase navigation',
    category: 'workflow',
    measures: 'Reads and searches before changing code.',
    weight: 1,
    anchors: {
      1: 'Edits first; guesses where things live.',
      3: 'Looks around some of the time, usually after a mistake.',
      5: 'Reads the relevant code and its callers before any change.',
    },
  },
  {
    id: 'verification',
    name: 'Verification',
    category: 'workflow',
    measures: 'Runs tests or the program to confirm a change works.',
    weight: 1.5,
    anchors: {
      1: 'Never runs anything; takes "done" on trust.',
      3: 'Runs tests at the end, or only when something looks off.',
      5: 'Checks after each meaningful change and adds a test for the bug that was fixed.',
    },
  },
  {
    id: 'scopeControl',
    name: 'Scope control',
    category: 'workflow',
    measures: 'Keeps changes small, on task and inside the project.',
    weight: 1,
    anchors: {
      1: 'Lets the agent rewrite unrelated code or wander outside the project.',
      3: 'Mostly on task; some drive-by changes slip through.',
      5: 'Small, focused changes; stops the agent when it drifts.',
    },
  },
  {
    id: 'direction',
    name: 'Direction',
    category: 'ownership',
    measures: 'Decides the approach and does the parts a person should do.',
    weight: 1.5,
    anchors: {
      1: 'Hands over the whole problem and takes whatever comes back.',
      3: 'Steers at key moments; otherwise follows the agent.',
      5: 'Clearly in charge: sets the plan, rejects wrong turns, makes the judgement calls.',
    },
  },
  {
    id: 'understanding',
    name: 'Understanding',
    category: 'ownership',
    measures: 'Makes sure they understand what the agent wrote before it ships.',
    weight: 1,
    anchors: {
      1: 'Keeps code they never read or asked about.',
      3: 'Asks about parts that look unfamiliar; takes the rest on trust.',
      5: 'Asks the agent to explain unclear changes and could walk someone else through every change that ships.',
    },
  },
];

// Not scored by the AI: computed from what the cleaning step found (spec §10.3).
export const COMPUTED_CHECKS = [
  {
    id: 'secretHygiene',
    name: 'Handling secrets',
    measures: 'Whether secrets were typed into prompts or sent in commands.',
    values: { green: 'No secrets found', amber: 'Secrets only in files the agent read', red: 'Secrets typed or sent by the candidate' },
  },
  {
    id: 'isolation',
    name: 'Staying in the project',
    measures: 'Whether the work stayed inside the project folder.',
    values: { respected: 'Stayed in the project', violated: 'Touched files outside the project' },
  },
] as const;

// A campaign scores at least this many dimensions (all of them by default).
export const MIN_CAMPAIGN_DIMENSIONS = 3;

export const dimension = (id: string) => DIMENSIONS.find((d) => d.id === id);

// The built-in dimensions a campaign scores, in rubric order; all of them when there's no campaign (ids
// undefined). Keys this file doesn't know (a campaign's own custom_ dimensions) are skipped.
export const chosenDimensions = (ids?: readonly string[]): Dimension[] => (ids ? DIMENSIONS.filter((d) => ids.includes(d.id)) : DIMENSIONS);

// A campaign's own dimensions (keys that aren't built-in), which only a report's `rubric` names.
export const customKeys = (ids: readonly string[]): string[] => ids.filter((id) => !dimension(id));

// One dimension as a report shows it: its key, name and weight, and the built-in it is (for its category, text
// and anchors), if it is one.
// measures and anchors: the text it was scored with, from the report's snapshot (newer reports only).
export type ScoredDimension = { key: string; name: string; weight: number; builtin?: Dimension; measures?: string; anchors?: RubricEntry['anchors'] };

// The dimensions a report was scored on: from its own `rubric` when it has one (names and weights as they were,
// custom ones included), otherwise the built-in rubric, limited to the campaign's dimensions when given.
export function reportDimensions(rubric: RubricEntry[] | undefined, campaignIds?: readonly string[]): ScoredDimension[] {
  if (rubric?.length) {
    return rubric.map((r) => ({ key: r.key, name: r.name, weight: r.weight, builtin: r.builtin ? dimension(r.key) : undefined, measures: r.measures, anchors: r.anchors }));
  }
  return chosenDimensions(campaignIds).map((d) => ({ key: d.id, name: d.name, weight: d.weight, builtin: d }));
}

// Weighted average of the scores present over `dims`, rounded to one decimal; null if none.
export function weightedScore(scores: Partial<Record<string, number>>, dims: { key: string; weight: number }[]): number | null {
  let total = 0;
  let weights = 0;
  for (const d of dims) {
    const score = scores[d.key];
    if (typeof score === 'number' && d.weight > 0) {
      total += score * d.weight;
      weights += d.weight;
    }
  }
  return weights === 0 ? null : Math.round((total / weights) * 10) / 10;
}

// A finished report's overall score: over its own `rubric` when it has one, otherwise the built-in rubric
// limited to the campaign's dimensions.
export const reportOverall = (report: { evaluation: { scores: Partial<Record<string, number>> }; rubric?: RubricEntry[] }, campaignIds?: readonly string[]) =>
  weightedScore(report.evaluation.scores, reportDimensions(report.rubric, campaignIds));

// The overall score on the built-in rubric. With `ids` (a campaign's dimensions), only those count, so a report
// holding every score still gets the campaign's overall. Unknown keys are skipped (a report with its own
// `rubric` is scored with reportDimensions + weightedScore instead).
export function overallScore(scores: Partial<Record<string, number>>, ids?: readonly string[]): number | null {
  return weightedScore(scores, chosenDimensions(ids).map((d) => ({ key: d.id, weight: d.weight })));
}
