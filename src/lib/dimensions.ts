// A campaign's own rubric (eval-backend docs/ACCOUNTS.md "Round 2, phase 3" and its clarifications): the rules for
// its dimensions, as the backend applies them (400 otherwise). Both data sources check a change here first, and the
// campaign page's forms show the same sentences, so a refusal reads as a sentence, not the backend's 400.
//
//   name      1–60 characters after trimming; no line breaks, < or >
//   measures  how to measure it, 10–1000 characters after trimming; no < or > (line breaks are fine)
//   anchors   optional; when given, all three of 1, 3 and 5, each 1–300 characters; no < or >
//   weight    0.5 to 3 in steps of 0.5
//   count     3 to 20 dimensions per campaign (409 past either end)
// Built-in dimensions keep the shared rubric's text: only their weight can change.

import { MIN_CAMPAIGN_DIMENSIONS } from './rubric';
import type { DimensionAnchors, DimensionUpdate, NewDimension } from './types';

export { MIN_CAMPAIGN_DIMENSIONS };
export const MAX_CAMPAIGN_DIMENSIONS = 20;
export const DIMENSION_NAME_MAX = 60;
export const MEASURES_MIN = 10;
export const MEASURES_MAX = 1000;
export const ANCHOR_MAX = 300;
// The weight choices: 0.5 to 3 in steps of 0.5. New dimensions start at 1, like most built-ins.
export const WEIGHTS = [0.5, 1, 1.5, 2, 2.5, 3] as const;
export const DEFAULT_WEIGHT = 1;
// The AI helper (POST /admin/rubric/enhance) takes a looser draft: up to 100 / 2000 characters, one of them filled.
export const ENHANCE_NAME_MAX = 100;
export const ENHANCE_MEASURES_MAX = 2000;

// The three levels a dimension describes; 2 and 4 sit between them.
export const LEVELS = [1, 3, 5] as const;
export const LEVEL_LABEL: Record<(typeof LEVELS)[number], string> = { 1: 'Weak', 3: 'Typical', 5: 'Strong' };

export type DimensionField = 'name' | 'measures' | 'anchors' | 'weight';
export type DimensionProblem = { field: DimensionField; message: string };

const ANGLES = /[<>]/;

export function checkWeight(weight: unknown): string | null {
  if (typeof weight !== 'number' || !WEIGHTS.includes(weight as (typeof WEIGHTS)[number])) return 'Choose a weight from 0.5 to 3, in steps of 0.5.';
  return null;
}

// The first problem with the fields that are present (undefined: not being changed), or null.
export function checkDimension(input: DimensionUpdate): DimensionProblem | null {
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
  if (input.weight !== undefined) {
    const problem = checkWeight(input.weight);
    if (problem) return { field: 'weight', message: problem };
  }
  return null;
}

// A new dimension needs a name, a description and a weight.
export function checkNewDimension(input: Partial<NewDimension>): DimensionProblem | null {
  return checkDimension({ name: input.name ?? '', measures: input.measures ?? '', anchors: input.anchors ?? null, weight: input.weight ?? NaN });
}

// The text as the backend stores it: trimmed.
export function cleanDimension<T extends DimensionUpdate>(input: T): T {
  const out: DimensionUpdate = { ...input };
  if (out.name !== undefined) out.name = out.name.trim();
  if (out.measures !== undefined) out.measures = out.measures.trim();
  if (out.anchors) out.anchors = { 1: out.anchors[1].trim(), 3: out.anchors[3].trim(), 5: out.anchors[5].trim() };
  return out as T;
}

// ---------------------------------------------------------------------------------------------
// The add and edit form's draft: plain strings, anchors always present (empty when not described).
// ---------------------------------------------------------------------------------------------

export type DimensionDraft = { name: string; measures: string; anchors: DimensionAnchors; weight: number };

export const EMPTY_ANCHORS: DimensionAnchors = { 1: '', 3: '', 5: '' };
export const EMPTY_DRAFT: DimensionDraft = { name: '', measures: '', anchors: EMPTY_ANCHORS, weight: DEFAULT_WEIGHT };

// The draft as a dimension to send, or the first problem. Three empty levels mean "no anchors" (null).
export function readDraft(draft: DimensionDraft): { dimension: NewDimension } | { problem: DimensionProblem } {
  const anchorsGiven = LEVELS.some((level) => draft.anchors[level].trim());
  const dimension = cleanDimension({ name: draft.name, measures: draft.measures, anchors: anchorsGiven ? draft.anchors : null, weight: draft.weight });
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
