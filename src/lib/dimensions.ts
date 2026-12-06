// The rubric's rules (eval-backend docs/ACCOUNTS.md "Round 2, phase 3", its clarifications, and "Rubric library per
// account"), as the backend applies them (400 otherwise). Both data sources check a change here first, and the forms
// show the same sentences, so a refusal reads as a sentence, not the backend's 400.
//
// The account's library (the Rubric page) holds the dimensions' text; campaigns copy what they pick, with a weight.
//   name      1–60 characters after trimming; no line breaks, < or >
//   measures  how to measure it, 10–1000 characters after trimming; no < or > (line breaks are fine)
//   anchors   optional; when given, all three of 1, 3 and 5, each 1–300 characters; no < or >
//   library   at most 50 of the account's own dimensions; the ten built-ins are always there and can't change
//   weight    a campaign's, 0.5 to 3 in steps of 0.5; new picks start at the default (built-ins: the rubric's, own: 1)
//   count     3 to 20 dimensions per campaign, no key twice (409 past either end on the campaign page)

import { MIN_CAMPAIGN_DIMENSIONS } from './rubric';
import type { DimensionAnchors, DimensionPick, LibraryDimensionUpdate, NewLibraryDimension } from './types';

export { MIN_CAMPAIGN_DIMENSIONS };
export const MAX_CAMPAIGN_DIMENSIONS = 20;
export const DIMENSION_NAME_MAX = 60;
export const MEASURES_MIN = 10;
export const MEASURES_MAX = 1000;
export const ANCHOR_MAX = 300;
export const MAX_LIBRARY_DIMENSIONS = 50;
// The weight choices: 0.5 to 3 in steps of 0.5. The account's own dimensions start at 1 in a campaign, like most built-ins.
export const WEIGHTS = [0.5, 1, 1.5, 2, 2.5, 3] as const;
export const DEFAULT_WEIGHT = 1; // the default weight of every one of the account's own dimensions (the backend sends it as defaultWeight)
// The AI helper (POST /admin/rubric/enhance) takes a looser draft: up to 100 / 2000 characters, one of them filled.
export const ENHANCE_NAME_MAX = 100;
export const ENHANCE_MEASURES_MAX = 2000;

// The three levels a dimension describes; 2 and 4 sit between them.
export const LEVELS = [1, 3, 5] as const;
export const LEVEL_LABEL: Record<(typeof LEVELS)[number], string> = { 1: 'Weak', 3: 'Typical', 5: 'Strong' };

export type DimensionField = 'name' | 'measures' | 'anchors';
export type DimensionProblem = { field: DimensionField; message: string };

const ANGLES = /[<>]/;

export function checkWeight(weight: unknown): string | null {
  if (typeof weight !== 'number' || !WEIGHTS.includes(weight as (typeof WEIGHTS)[number])) return 'Choose a weight from 0.5 to 3, in steps of 0.5.';
  return null;
}

// The first problem with the text fields that are present (undefined: not being changed), or null.
export function checkDimension(input: LibraryDimensionUpdate): DimensionProblem | null {
  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name) return { field: 'name', message: 'Enter a title.' };
    if (name.length > DIMENSION_NAME_MAX) return { field: 'name', message: `Keep the title to ${DIMENSION_NAME_MAX} characters or fewer.` };
    if (/[\r\n]/.test(name) || ANGLES.test(name)) return { field: 'name', message: 'The title can’t contain line breaks, < or >.' };
  }
  if (input.measures !== undefined) {
    const measures = input.measures.trim();
    if (measures.length < MEASURES_MIN) return { field: 'measures', message: `Describe how to measure it in at least ${MEASURES_MIN} characters.` };
    if (measures.length > MEASURES_MAX) return { field: 'measures', message: `Keep the description to ${MEASURES_MAX} characters or fewer.` };
    if (ANGLES.test(measures)) return { field: 'measures', message: 'The description can’t contain < or >.' };
  }
  if (input.anchors) {
    for (const level of LEVELS) {
      const text = input.anchors[level]?.trim() ?? '';
      if (!text) return { field: 'anchors', message: 'Describe all three levels, or leave all three empty.' };
      if (text.length > ANCHOR_MAX) return { field: 'anchors', message: `Keep each level to ${ANCHOR_MAX} characters or fewer.` };
      if (ANGLES.test(text)) return { field: 'anchors', message: 'The levels can’t contain < or >.' };
    }
  }
  return null;
}

// A new library dimension needs a name and a description; the levels are optional.
export function checkNewDimension(input: Partial<NewLibraryDimension>): DimensionProblem | null {
  return checkDimension({ name: input.name ?? '', measures: input.measures ?? '', anchors: input.anchors ?? null });
}

// A new campaign's picks: 3 to 20, no key twice, each with a weight from the choices.
export function checkPicks(picks: DimensionPick[]): string | null {
  if (picks.length < MIN_CAMPAIGN_DIMENSIONS) return `Pick at least ${MIN_CAMPAIGN_DIMENSIONS} dimensions.`;
  if (picks.length > MAX_CAMPAIGN_DIMENSIONS) return `Pick at most ${MAX_CAMPAIGN_DIMENSIONS} dimensions.`;
  if (new Set(picks.map((p) => p.key)).size !== picks.length) return 'Each dimension can be picked once.';
  for (const p of picks) {
    const problem = checkWeight(p.weight);
    if (problem) return problem;
  }
  return null;
}

// The text as the backend stores it: trimmed.
export function cleanDimension<T extends LibraryDimensionUpdate>(input: T): T {
  const out: LibraryDimensionUpdate = { ...input };
  if (out.name !== undefined) out.name = out.name.trim();
  if (out.measures !== undefined) out.measures = out.measures.trim();
  if (out.anchors) out.anchors = { 1: out.anchors[1].trim(), 3: out.anchors[3].trim(), 5: out.anchors[5].trim() };
  return out as T;
}

// ---------------------------------------------------------------------------------------------
// The add and edit form's draft: plain strings, anchors always present (empty when not described).
// ---------------------------------------------------------------------------------------------

export type DimensionDraft = { name: string; measures: string; anchors: DimensionAnchors };

export const EMPTY_ANCHORS: DimensionAnchors = { 1: '', 3: '', 5: '' };
export const EMPTY_DRAFT: DimensionDraft = { name: '', measures: '', anchors: EMPTY_ANCHORS };

// The draft as a dimension to send, or the first problem. Three empty levels mean "no anchors" (null).
export function readDraft(draft: DimensionDraft): { dimension: NewLibraryDimension } | { problem: DimensionProblem } {
  const anchorsGiven = LEVELS.some((level) => draft.anchors[level].trim());
  const dimension = cleanDimension({ name: draft.name, measures: draft.measures, anchors: anchorsGiven ? draft.anchors : null });
  const problem = checkNewDimension(dimension);
  return problem ? { problem } : { dimension };
}

// The AI helper needs something to work from: a title or a description.
export function checkEnhanceDraft(draft: { name: string; measures: string }): string | null {
  const name = draft.name.trim();
  const measures = draft.measures.trim();
  if (!name && !measures) return 'Write a title or a description first, then the AI can improve it.';
  if (name.length > ENHANCE_NAME_MAX || measures.length > ENHANCE_MEASURES_MAX) return 'The draft is too long for the AI to improve. Shorten it first.';
  return null;
}

// Each dimension's share of the overall score, in whole percent (weights / their total).
export const weightShare = (weight: number, total: number) => (total > 0 ? Math.round((weight / total) * 100) : 0);
