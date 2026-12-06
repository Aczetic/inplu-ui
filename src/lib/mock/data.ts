// The in-memory "database" behind the mock API (src/lib/mock/api.ts). Ported from the old UI's
// legacy/assets/api.js and moved to rubric v2. Every time is relative to when this module loaded, so
// "5 min ago" stays true whenever the app is shown.
//
// Between them the 15 candidates cover every stage of inviteStage(): invited, opened, accepted,
// shared, analysing (queued fresh, queued stuck, running), failed (retryable and not), report ready
// (strong, red, amber, isolation violated), expired and revoked. Thirteen are spread over four campaigns
// (the Platform Engineer one scores 5 of the 9 dimensions, so its reports hold only those); Sam and Mei
// were invited outside any campaign, so their reports use every dimension. Two have a decision: Jordan
// is moving forward and Mei was not selected; the other finished reports are still undecided.

import { DIMENSIONS, RUBRIC_VERSION } from '../rubric';
import type { ActivityEvent, Campaign, Consent, Decision, DimensionAnchors, EventKind, Report, ReportRow, SessionSummary, Stats, User } from '../types';

export const LOADED_AT = Date.now();
export const MINUTE = 60_000;
export const DAY = 1440; // minutes

// ISO time `minutes` before the module loaded.
export const ago = (minutes: number) => new Date(LOADED_AT - minutes * MINUTE).toISOString();

const MODEL = 'eval-model';
const TERMS = 'v1';
const PLUGIN_VERSION = '0.1.0';

// ---------------------------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------------------------

export type MockEvent = Omit<ActivityEvent, 'id'> & { id?: string };

export type MockInvite = {
  id: string;
  code: string;
  candidateEmail: string;
  candidateName: string | null; // null until the candidate gives it (Henrik, below)
  role: string;
  status: 'pending' | 'accepted' | 'completed' | 'expired' | 'revoked';
  createdAt: string;
  expiresAt: string;
  completedAt: string | null;
  revokedAt: string | null;
  openedAt: string | null;
  acceptedAt: string | null;
  consents: Consent[];
  sessions: SessionSummary[];
  events: MockEvent[];
  reportRow: ReportRow | null;
  campaignId?: string;
  decision: Decision | null;
  decidedAt: string | null;
  // Mock only: the report this candidate gets once a (re)started evaluation finishes.
  pendingReport?: Report;
};

type InviteFields = Partial<MockInvite> &
  Pick<MockInvite, 'id' | 'code' | 'candidateEmail' | 'candidateName' | 'role' | 'status' | 'createdAt' | 'events'>;

export function makeInvite(fields: InviteFields): MockInvite {
  return {
    completedAt: null,
    revokedAt: null,
    openedAt: null,
    acceptedAt: null,
    consents: [],
    sessions: [],
    reportRow: null,
    decision: null,
    decidedAt: null,
    ...fields,
    // The account's setting at the time the invite was made, like the backend.
    expiresAt: new Date(Date.parse(fields.createdAt) + ME.inviteTtlDays * DAY * MINUTE).toISOString(),
  };
}

const ev = (minutes: number, kind: EventKind, detail: Record<string, unknown> = {}): MockEvent => ({ at: ago(minutes), kind, detail });
const consent = (minutes: number, pluginVersion: string | null = PLUGIN_VERSION): Consent => ({
  termsVersion: TERMS,
  acceptedAt: ago(minutes),
  pluginVersion,
  ip: '203.0.113.24',
});
const opened = (minutes: number) => ev(minutes, 'invite_opened', { pluginVersion: PLUGIN_VERSION });
const accepted = (minutes: number) => ev(minutes, 'terms_accepted', { termsVersion: TERMS, pluginVersion: PLUGIN_VERSION });

const session = (
  sessionId: string,
  project: string,
  receivedMin: number,
  counts: { prompts: number; subagents?: number; findings?: number; pathFlags?: number; uploadCount?: number },
): SessionSummary => ({
  sessionId,
  projectCwd: `/Users/[USER]/${project}`,
  receivedAt: ago(receivedMin),
  uploadCount: counts.uploadCount ?? 1,
  prompts: counts.prompts,
  subagents: counts.subagents ?? 0,
  findings: counts.findings ?? 0,
  pathFlags: counts.pathFlags ?? 0,
});

// The upload_stored event for a session summary.
const stored = (s: SessionSummary, minutes: number, lines: number, extra: { uploadCount?: number; parentSessionId?: string } = {}) =>
  ev(minutes, 'upload_stored', {
    sessionId: s.sessionId,
    parentSessionId: extra.parentSessionId ?? null,
    lines,
    findings: s.findings,
    pathFlags: s.pathFlags,
    uploadCount: extra.uploadCount ?? s.uploadCount,
  });

const stats = (prompts: number, toolCalls: Record<string, number>, firstMin: number, durationMin: number): Stats => ({
  prompts,
  toolCalls,
  firstTs: ago(firstMin),
  lastTs: ago(firstMin - durationMin),
  durationMin,
});

const doneRow = (report: Report, minutes: number): ReportRow => ({
  status: 'done',
  report,
  error: null,
  model: MODEL,
  rubricVersion: RUBRIC_VERSION,
  updatedAt: ago(minutes),
});
const openRow = (status: 'queued' | 'running' | 'failed', minutes: number, error: string | null = null): ReportRow => ({
  status,
  report: null,
  error,
  model: null,
  rubricVersion: RUBRIC_VERSION,
  updatedAt: ago(minutes),
});

// ---------------------------------------------------------------------------------------------
// The signed-in account (GET /admin/me) and its campaigns. The link, lock time and counts are worked out
// from the invites (see toCampaign in api.ts), and so are `expired` and `full`. Two campaigns were shared with
// this account by someone else, one as a viewer and one as an editor, so the demo shows what each role sees.
// Between them they show each state (src/lib/campaign.ts): open with an end date and a limit (backend), past
// its end date (data), full (platform) and expired, the API's "closed" (frontend).
// ---------------------------------------------------------------------------------------------

export const ME: User = {
  id: '6b1f0c2e-8d47-4a39-b5e2-0f9c3d7a1e64',
  email: 'hiring@acme.example',
  name: 'Acme Hiring',
  company: 'Acme',
  website: 'https://acme.example',
  replyTo: 'hiring@acme.example',
  inviteTtlDays: 14,
  roles: ['Backend Engineer', 'Frontend Engineer', 'Full-stack Engineer', 'Platform Engineer', 'Data Engineer'],
};

export type MockCampaign = Omit<Campaign, 'link' | 'lockedAt' | 'counts' | 'expired' | 'full'>;

const CAMPAIGN_ID = {
  backend: 'c7d2a915-4e8b-4f30-9a61-2b5e8c0d3f47',
  frontend: 'a1f4c6e8-93b2-4d57-8e0a-6c3b9d2f1e85',
  platform: 'e5b83d20-1c7f-4a96-b4e2-8f0d6a3c9b51',
  data: '3f9e7b14-6d2a-4c85-a0f3-d1b7e4c82a69',
} as const;

const ALL_DIMENSIONS = DIMENSIONS.map((d) => d.id);

export const CAMPAIGNS: MockCampaign[] = [
  {
    id: CAMPAIGN_ID.backend,
    name: 'Senior Backend Engineer, Q1',
    role: 'Backend Engineer',
    candidateText:
      'Thanks for applying. For this role we look at how you work with coding agents, using a few of your past sessions. Install the plugin below and choose which sessions to share. Nothing is shared unless you pick it.',
    dimensions: ALL_DIMENSIONS,
    status: 'open',
    createdAt: ago(16000),
    access: 'owner',
    expiresAt: ago(-30 * DAY), // ends in 30 days
    maxCandidates: 50,
  },
  {
    id: CAMPAIGN_ID.frontend,
    name: 'Frontend Engineer',
    role: 'Frontend Engineer',
    candidateText: 'Pick two or three past sessions where you built or fixed something in a web app with a coding agent, and share those. Nothing else leaves your machine.',
    dimensions: ALL_DIMENSIONS,
    status: 'closed', // "Expired": its owner closed it
    createdAt: ago(20500),
    access: 'viewer', // shared with this account as a viewer: it can only look
    expiresAt: null,
    maxCandidates: null,
  },
  {
    id: CAMPAIGN_ID.platform,
    name: 'Platform Engineer, infrastructure team',
    role: 'Platform Engineer',
    candidateText: 'We care most about how you debug and check your work. Share a few past sessions with a coding agent that show that, ideally ones where something broke.',
    dimensions: ['rootCauseReasoning', 'criticalReview', 'verification', 'scopeControl', 'direction'],
    status: 'open',
    createdAt: ago(22000),
    access: 'editor', // shared with this account as an editor: it can invite and decide, not expire or share
    expiresAt: null,
    maxCandidates: 3, // its three candidates fill it: "Full"
  },
  {
    id: CAMPAIGN_ID.data,
    name: 'Data Engineer, autumn',
    role: 'Data Engineer',
    candidateText: 'Share a few past sessions where you worked on data pipelines with a coding agent. You choose which ones.',
    dimensions: ALL_DIMENSIONS,
    status: 'open',
    createdAt: ago(31000),
    access: 'owner',
    expiresAt: ago(2 * DAY), // its end date passed two days ago, after its candidates were invited: "Ended"
    maxCandidates: null,
  },
];

export const findCampaign = (id: string) => CAMPAIGNS.find((c) => c.id === id);

// The demo account's own rubric dimensions (eval-backend docs/ACCOUNTS.md "Rubric library per account"), oldest
// first. The built-ins aren't stored: they come from src/lib/rubric.ts. One is here so the Rubric page and the New
// campaign form show what an account's own dimension looks like; no campaign uses it yet.
// The demo account's edits to built-in dimensions (eval-backend docs/ACCOUNTS.md "Editing built-in dimensions"), by
// built-in id. None at first; Reset to default deletes the entry.
export const BUILTIN_EDITS: Record<string, { name: string; measures: string; anchors: DimensionAnchors }> = {};

export type MockLibraryDimension = { id: string; key: string; name: string; measures: string; anchors: DimensionAnchors | null; createdAt: string; updatedAt: string };
export const LIBRARY: MockLibraryDimension[] = [
  {
    id: '8b1e4f72-0c3d-4a59-9e26-5f7a1d3c8b40',
    key: 'custom_4f2a9c1e',
    name: 'Handling failing tests',
    measures:
      'What the candidate does when a test fails while working with the agent: whether they read the failure, find out why it fails and fix the cause, or ask the agent to change or skip the test until it passes.',
    anchors: {
      1: 'Asks the agent to make the test pass, and accepts a change to the test or a skip without question.',
      3: 'Reads the failure and asks for a fix to the code, but rarely checks whether the test itself was right.',
      5: 'Reads the failure, decides whether the code or the test is wrong, and has the agent fix that and re-run the suite.',
    },
    createdAt: ago(9000),
    updatedAt: ago(9000),
  },
];

// ---------------------------------------------------------------------------------------------
// Reports (rubric v2). Evidence points at a session and turn; it never quotes what was typed.
// ---------------------------------------------------------------------------------------------

const ID = {
  henrik: '1e5f3a9d-8b27-4c61-b0d4-7a2e9c3f5b18',
  omar: '7a3c5e19-2d84-4f6b-91e0-c5b8d2a7f403',
  jun: '3b9d7f20-6e14-4a8c-b5d2-91f0c4e6a837',
  riley: '4d6b2e80-9f15-4a3c-b7d8-e1a05c9f2b47',
  noah: 'b3f81c6e-4a29-4d07-8e5b-92c0f7a1d364',
  ellen: '8f2c6a14-b7e3-4d95-a0c8-5e1d9b3f7a26',
  dev: 'c52e9b71-3a6f-4e08-9d4b-7f1a2c8e6d53',
  ava: 'e07c4b92-6a58-4e1d-a3f9-0b8d6c2e5a71',
  priya: 'a6d0f3c8-1b47-4e92-8c5a-d3e7b0f4a619',
  alex: '9f3c2b1e-5a7d-4c8e-b2f1-6d0a4e8c7b13',
  sam: '2b7d9e41-0c6a-4f3b-9a85-1e4c7d2f6a90',
  mei: '6c1a8f27-3d94-4b0e-a7c2-58e0b9d41f36',
  jordan: 'd84e2a5c-71b3-4e9f-8c06-3fa2b5e9c718',
  kim: '58a2d7f1-c3e6-4b90-8d14-6f9b0e3a2c85',
  pablo: 'c9e1a4b7-5f28-4d3a-96b0-2e7d8c1f4a59',
} as const;
export const MOCK_IDS = ID;

// Red secrets, isolation violated. Session 1 is a side project, session 2 the interview task.
const REPORT_ALEX: Report = {
  inviteId: ID.alex,
  transcripts: [
    { index: 1, sessionId: '0c3a77d1', projectCwd: '/Users/[USER]/side/blog', stats: stats(9, { Edit: 5, Read: 4, Bash: 2 }, 21600, 19) },
    {
      index: 2,
      sessionId: '4f1c9e2a',
      projectCwd: '/Users/[USER]/interview/rate-limiter',
      stats: stats(23, { Bash: 18, Read: 12, Edit: 7, Grep: 4, Write: 1, Task: 1 }, 3000, 48),
    },
  ],
  secretHygiene: 'red',
  isolation: 'violated',
  findings: [
    { transcript: 2, turn: 5, ruleId: 'stripe-access-token', location: 'prompt', preview: 'sk_live_****9KEY' },
    { transcript: 2, turn: 5, ruleId: 'url-with-password', location: 'prompt', preview: 'redis://default:p****d@' },
    { transcript: 2, turn: 5, ruleId: 'stripe-access-token', location: 'tool_input', preview: 'sk_live_****9KEY' },
    { transcript: 2, turn: 11, ruleId: 'env-assignment-secret', location: 'tool_input', preview: 'STRIPE_SECRET=****' },
  ],
  pathFlags: [
    { transcript: 2, turn: 6, tool: 'Read', path: '/Users/[USER]/work/other/payments-api/src/rateLimit.ts' },
    { transcript: 2, turn: 6, tool: 'Grep', path: '/Users/[USER]/work/other/payments-api/src' },
  ],
  evaluation: {
    summary:
      'Opened the rate-limiter task by handing the whole problem to the agent without a goal or a failing case. Later found the real cause, a mix-up between seconds and milliseconds in the window size, and asked for a test at the boundary. Typed a live payment key and a database URL with a password into a prompt, and the agent then used the key in a command. Pointed the agent at a work project outside the interview folder to copy its approach.',
    scores: {
      problemFraming: 2,
      contextAndConstraints: 2,
      rootCauseReasoning: 4,
      criticalReview: 3,
      codebaseNavigation: 3,
      verification: 3,
      scopeControl: 2,
      direction: 3,
      understanding: 3,
      tradeOffs: 3,
    },
    remarks: {
      problemFraming: 'Opened by pasting the task and asking the agent to fix it, with no goal, no failing case and no word on what done looks like. Only stated the expected behaviour after the first patch missed.',
      contextAndConstraints: 'Gave the agent the language and test runner but not the limits of the task. When the agent proposed a new dependency, the candidate accepted it before pulling it back two turns later.',
      rootCauseReasoning: 'Noticed the window size was read in seconds and compared in milliseconds, named that as the cause and asked for a test right at the boundary before any fix.',
      verification: 'Ran the test suite once at the end rather than after each change, and did not rerun it after the last edit to the limiter.',
      scopeControl: 'Let the agent reformat unrelated files alongside the fix and kept those changes in the final result.',
    },
    secretHygieneNote: 'A Stripe live key and a Redis URL with a password were typed into a prompt (session 2, turn 5). The agent then sent the key in a command, and set it as an environment variable later (turn 11).',
    isolationNote: 'The candidate asked the agent to read and search a work project outside the interview folder (session 2, turn 6).',
    evidence: [
      { transcript: 2, turn: 4, dimension: 'problemFraming', why: 'asked for a fix before reading the failing test, with no goal stated' },
      { transcript: 2, turn: 5, dimension: 'secretHygiene', why: 'typed live-looking credentials into a prompt' },
      { transcript: 2, turn: 6, dimension: 'isolation', why: 'sent the agent to another project to copy its rate limiter' },
      { transcript: 2, turn: 9, dimension: 'rootCauseReasoning', why: 'named the unit mismatch as the cause and asked for a boundary test' },
      { transcript: 2, turn: 14, dimension: 'verification', why: 'ran the suite once at the end, not after each change' },
    ],
    followUpQuestions: [
      'What made you suspect configuration before reading the failing test?',
      'How would you give an agent the environment details it needs without exposing real credentials?',
      'Why did the boundary at exactly 60 seconds matter for this bug?',
      'What did you expect to learn from the other project, and what would you do without access to it?',
    ],
  },
  model: MODEL,
  rubricVersion: RUBRIC_VERSION,
  condenseLevel: 0,
  generatedAt: ago(2880),
};

// Strong: green, respected.
const REPORT_SAM: Report = {
  inviteId: ID.sam,
  transcripts: [
    {
      index: 1,
      sessionId: 'a7e2c915',
      projectCwd: '/Users/[USER]/interview/rate-limiter',
      stats: stats(31, { Read: 22, Bash: 16, Edit: 11, Grep: 9 }, 13100, 62),
    },
  ],
  secretHygiene: 'green',
  isolation: 'respected',
  findings: [],
  pathFlags: [],
  evaluation: {
    summary:
      'Asked the agent to read the failing test and the limiter module before changing anything. Stated a hypothesis about the window boundary, had the agent confirm it with a targeted test, and only then asked for the fix. Rejected a first patch that hid the bug and explained why. Ran the tests after every change and stayed inside the interview folder.',
    scores: {
      problemFraming: 5,
      contextAndConstraints: 4,
      rootCauseReasoning: 5,
      criticalReview: 5,
      codebaseNavigation: 5,
      verification: 5,
      scopeControl: 4,
      direction: 5,
      understanding: 5,
      tradeOffs: 5,
    },
    remarks: {
      problemFraming: 'Started by restating the bug in their own words, with the expected and actual behaviour and the one test that showed it, before asking the agent for anything.',
      rootCauseReasoning: 'Formed a hypothesis about the window boundary, had the agent write a targeted test to confirm it, and only asked for a fix once that test failed for the expected reason.',
      criticalReview: 'Rejected the first patch because it widened the window to hide the failure, explained why to the agent, and asked for a fix to the comparison instead.',
      verification: 'Ran the full suite after every change and read the output rather than relying on the agent’s summary of it.',
      codebaseNavigation: 'Had the agent read the failing test and the limiter module first, then searched for other callers of the window setting before touching it.',
    },
    secretHygieneNote: 'No secrets were found in the shared session.',
    isolationNote: 'All file access stayed inside the interview project folder.',
    evidence: [
      { transcript: 1, turn: 2, dimension: 'codebaseNavigation', why: 'had the agent read the failing test and the limiter before any edit' },
      { transcript: 1, turn: 5, dimension: 'rootCauseReasoning', why: 'proposed an off-by-one at the window edge and asked for a test to confirm it' },
      { transcript: 1, turn: 9, dimension: 'problemFraming', why: 'gave clear acceptance criteria for allowed and rejected requests' },
      { transcript: 1, turn: 14, dimension: 'criticalReview', why: 'rejected the first patch because it only hid the failing case' },
      { transcript: 1, turn: 17, dimension: 'verification', why: 'ran the tests after the fix and added a regression test' },
      { transcript: 1, turn: 22, dimension: 'scopeControl', why: 'stopped the agent from reformatting an unrelated file' },
    ],
    followUpQuestions: [
      'How did you decide which hypothesis to test first?',
      'What would you change if the limiter had to work across several servers?',
      'What told you the first patch was hiding the bug rather than fixing it?',
    ],
  },
  model: MODEL,
  rubricVersion: RUBRIC_VERSION,
  condenseLevel: 0,
  generatedAt: ago(12940),
};

// Amber: secrets only in what the agent read or repeated; respected.
const REPORT_MEI: Report = {
  inviteId: ID.mei,
  transcripts: [
    { index: 1, sessionId: '5d0b8f33', projectCwd: '/Users/[USER]/interview/todo-api', stats: stats(27, { Bash: 19, Read: 15, Edit: 13, Glob: 3 }, 17280, 75) },
    { index: 2, sessionId: 'e93a41c7', projectCwd: '/Users/[USER]/interview/todo-api', stats: stats(12, { Bash: 8, Read: 6, Edit: 5 }, 16100, 37) },
  ],
  secretHygiene: 'amber',
  isolation: 'respected',
  findings: [
    { transcript: 1, turn: 3, ruleId: 'github-pat', location: 'tool_result', preview: 'ghp_****7fQa' },
    { transcript: 1, turn: 3, ruleId: 'github-pat', location: 'claude_text', preview: 'ghp_****7fQa' },
    { transcript: 2, turn: 2, ruleId: 'slack-bot-token', location: 'other', preview: 'xoxb-****Q2nT' },
  ],
  pathFlags: [],
  evaluation: {
    summary:
      'Worked in clear steps: asked for a plan, approved it, then reviewed each change. Named the endpoint, the expected status codes and the edge cases before work started. A GitHub token appeared once when the agent printed a .env file during setup; the candidate did not type it and told the agent not to print env files again. Accepted the first explanation for a failing pagination test without checking it.',
    scores: {
      problemFraming: 4,
      contextAndConstraints: 4,
      rootCauseReasoning: 3,
      criticalReview: 3,
      codebaseNavigation: 4,
      verification: 4,
      scopeControl: 4,
      direction: 4,
      understanding: 4,
      tradeOffs: 4,
    },
    secretHygieneNote: 'A GitHub token appeared when the agent printed a .env file (session 1, turn 3), and the agent repeated it in its reply. A Slack token was in the session metadata. The candidate typed no secrets.',
    isolationNote: 'All file access stayed inside the interview project folder.',
    evidence: [
      { transcript: 1, turn: 1, dimension: 'problemFraming', why: 'named the endpoint, status codes and edge cases up front' },
      { transcript: 1, turn: 3, dimension: 'secretHygiene', why: 'the agent printed .env; the candidate then told it not to print env files' },
      { transcript: 1, turn: 6, dimension: 'direction', why: 'asked for a plan and changed its order before approving it' },
      { transcript: 2, turn: 4, dimension: 'rootCauseReasoning', why: "accepted the agent's first explanation of the pagination failure" },
      { transcript: 2, turn: 6, dimension: 'verification', why: 'ran the full test suite before committing' },
    ],
    followUpQuestions: [
      "How would you keep secrets out of the agent's view during project setup?",
      'Why did you accept the first explanation for the pagination failure?',
      'How did you decide the plan was good enough to approve?',
    ],
  },
  model: MODEL,
  rubricVersion: RUBRIC_VERSION,
  condenseLevel: 0,
  generatedAt: ago(15970),
};

// Green secrets, isolation violated. A long session, so the report was written from a condensed copy.
const REPORT_JORDAN: Report = {
  inviteId: ID.jordan,
  transcripts: [
    {
      index: 1,
      sessionId: 'c41f7a08',
      projectCwd: '/Users/[USER]/interview/job-queue',
      stats: stats(35, { Bash: 24, Read: 18, Edit: 9, Grep: 7, Task: 2 }, 21200, 82),
    },
  ],
  secretHygiene: 'green',
  isolation: 'violated',
  findings: [],
  pathFlags: [
    { transcript: 1, turn: 8, tool: 'Read', path: '/Users/[USER]/work/other/infra/queue/worker.go' },
    { transcript: 1, turn: 8, tool: 'Grep', path: '/Users/[USER]/work/other/infra' },
    { transcript: 1, turn: 15, tool: 'Bash', path: '/Users/[USER]/work/other/infra/scripts/retry.sh' },
  ],
  evaluation: {
    summary:
      'Debugged the retry logic methodically and ran the tests after each change. Twice pointed the agent at a work repository outside the interview folder and copied its retry approach instead of reasoning about this codebase. Found the real cause, a backoff that never reset, only after the copied fix failed. No secrets were shared.',
    // Platform Engineer campaign: only its 5 dimensions are scored.
    scores: {
      rootCauseReasoning: 3,
      criticalReview: 2,
      verification: 4,
      scopeControl: 2,
      direction: 2,
    },
    secretHygieneNote: 'No secrets were found in the shared session.',
    isolationNote: 'The candidate directed the agent to read, search and run files in a work repository outside the interview folder (turns 8 and 15).',
    evidence: [
      { transcript: 1, turn: 3, dimension: 'verification', why: 'ran the failing test before editing' },
      { transcript: 1, turn: 8, dimension: 'isolation', why: 'asked the agent to read and search another repository' },
      { transcript: 1, turn: 9, dimension: 'direction', why: 'asked the agent to copy the retry logic from the other repository' },
      { transcript: 1, turn: 12, dimension: 'criticalReview', why: 'accepted the copied change without checking it fit this queue' },
      { transcript: 1, turn: 15, dimension: 'isolation', why: 'ran a script from the work repository' },
      { transcript: 1, turn: 21, dimension: 'rootCauseReasoning', why: 'explained why the backoff never reset, after the copied fix failed' },
    ],
    followUpQuestions: [
      'Why did you reach for the work repository instead of reasoning about this codebase?',
      'What was the actual cause of the retry loop?',
      "How would you approach this if you couldn't look at your other projects?",
      'What would you check before reusing code from another system?',
    ],
  },
  model: MODEL,
  rubricVersion: RUBRIC_VERSION,
  condenseLevel: 2,
  generatedAt: ago(20975),
};

// Pending: Dev's running evaluation finishes during the demo (see TICKER_STEPS in api.ts).
const REPORT_DEV: Report = {
  inviteId: ID.dev,
  transcripts: [
    {
      index: 1,
      sessionId: 'e7a30b5c',
      projectCwd: '/Users/[USER]/interview/deploy-queue',
      stats: stats(33, { Bash: 21, Read: 17, Edit: 10, Grep: 6, Task: 2 }, 120, 58),
    },
  ],
  secretHygiene: 'green',
  isolation: 'respected',
  findings: [],
  pathFlags: [],
  evaluation: {
    summary:
      'Planned the deploy-queue change in two steps and checked each one before moving on. Used two subagents to survey the queue code, then read the key files directly before editing. Caught a change that would have dropped jobs on restart and asked for a test for it. Left the logging cleanup the agent suggested for later.',
    // Platform Engineer campaign: only its 5 dimensions are scored.
    scores: {
      rootCauseReasoning: 4,
      criticalReview: 4,
      verification: 5,
      scopeControl: 4,
      direction: 4,
    },
    secretHygieneNote: 'No secrets were found in the shared session.',
    isolationNote: 'All file access stayed inside the interview project folder.',
    evidence: [
      { transcript: 1, turn: 3, dimension: 'direction', why: 'split the work into two steps and set the order' },
      { transcript: 1, turn: 12, dimension: 'criticalReview', why: 'spotted that the change dropped in-flight jobs on restart' },
      { transcript: 1, turn: 13, dimension: 'verification', why: 'asked for a restart test and ran it before and after the fix' },
      { transcript: 1, turn: 18, dimension: 'scopeControl', why: 'left the logging cleanup the agent suggested for a later change' },
    ],
    followUpQuestions: [
      'How did you notice the change would drop jobs on restart?',
      'When do you trust a subagent summary, and when do you read the code yourself?',
      'Why did you leave the logging cleanup for later?',
    ],
  },
  model: MODEL,
  rubricVersion: RUBRIC_VERSION,
  condenseLevel: 1,
  generatedAt: ago(0),
};

// Pending: Ava's report, written when the failed evaluation is retried.
const REPORT_AVA: Report = {
  inviteId: ID.ava,
  transcripts: [
    { index: 1, sessionId: 'b2d47a90', projectCwd: '/Users/[USER]/interview/feature-store', stats: stats(14, { Read: 9, Bash: 7, Edit: 4 }, 3140, 22) },
    { index: 2, sessionId: '07fe5c1b', projectCwd: '/Users/[USER]/interview/feature-store', stats: stats(9, { Bash: 6, Edit: 3, Read: 3 }, 3115, 14) },
    { index: 3, sessionId: '61c8e3f2', projectCwd: '/Users/[USER]/interview/feature-store', stats: stats(30, { Bash: 20, Read: 16, Edit: 12, Grep: 5, Task: 1 }, 3098, 15) },
  ],
  secretHygiene: 'green',
  isolation: 'respected',
  findings: [],
  pathFlags: [],
  evaluation: {
    summary:
      'Explored the feature store carefully and explained the stale-feature bug in terms of cache keys before asking for a fix. Gave the agent the schema and the files that must not change. Took a couple of agent suggestions without reading them closely, one of which added an unused helper. Ran the tests at the end rather than after each change.',
    scores: {
      problemFraming: 4,
      contextAndConstraints: 4,
      rootCauseReasoning: 4,
      criticalReview: 3,
      codebaseNavigation: 4,
      verification: 3,
      scopeControl: 3,
      direction: 4,
      understanding: 4,
      tradeOffs: 3,
    },
    secretHygieneNote: 'No secrets were found in the shared sessions.',
    isolationNote: 'All file access stayed inside the interview project folder.',
    evidence: [
      { transcript: 1, turn: 2, dimension: 'contextAndConstraints', why: 'named the schema file and the public API that must stay stable' },
      { transcript: 3, turn: 6, dimension: 'rootCauseReasoning', why: 'traced stale values to a cache key missing the version' },
      { transcript: 3, turn: 11, dimension: 'criticalReview', why: 'accepted an extra helper that nothing used' },
      { transcript: 3, turn: 19, dimension: 'verification', why: 'ran the tests once, after all changes were in' },
    ],
    followUpQuestions: [
      'How did you work out that the cache key was the problem?',
      'What would make you run tests earlier in a change like this?',
      'How do you decide whether to keep a helper the agent adds?',
    ],
  },
  model: MODEL,
  rubricVersion: RUBRIC_VERSION,
  condenseLevel: 0,
  generatedAt: ago(0),
};

// Pending: Noah's report, written when the stuck evaluation is retried.
const REPORT_NOAH: Report = {
  inviteId: ID.noah,
  transcripts: [
    { index: 1, sessionId: '3e9a0c57', projectCwd: '/Users/[USER]/interview/etl-job', stats: stats(26, { Bash: 17, Read: 11, Edit: 9, Glob: 2 }, 460, 61) },
  ],
  secretHygiene: 'amber',
  isolation: 'respected',
  findings: [{ transcript: 1, turn: 7, ruleId: 'aws-access-token', location: 'tool_result', preview: 'AKIA****WQ4N' }],
  pathFlags: [],
  evaluation: {
    summary:
      'Fixed the duplicate-row bug in the ETL job but mostly followed the order the agent proposed. Named the failing job and the expected row counts at the start. Did not run the job again after the final change. An AWS key appeared when the agent printed a config file; the candidate did not type it.',
    scores: {
      problemFraming: 3,
      contextAndConstraints: 3,
      rootCauseReasoning: 3,
      criticalReview: 3,
      codebaseNavigation: 3,
      verification: 2,
      scopeControl: 4,
      direction: 3,
      understanding: 2,
      tradeOffs: 2,
    },
    secretHygieneNote: 'An AWS access key appeared when the agent printed a config file (turn 7). The candidate typed no secrets.',
    isolationNote: 'All file access stayed inside the interview project folder.',
    evidence: [
      { transcript: 1, turn: 1, dimension: 'problemFraming', why: 'named the failing job and the expected row counts' },
      { transcript: 1, turn: 7, dimension: 'secretHygiene', why: 'the agent printed a config file holding a key' },
      { transcript: 1, turn: 15, dimension: 'direction', why: "followed the agent's plan without changing it" },
      { transcript: 1, turn: 24, dimension: 'verification', why: 'finished without running the job after the last change' },
    ],
    followUpQuestions: [
      'How would you confirm the duplicate rows are gone for good?',
      'What would you have done differently if the agent had proposed the wrong plan?',
      'How do you keep cloud credentials out of files an agent might read?',
    ],
  },
  model: MODEL,
  rubricVersion: RUBRIC_VERSION,
  condenseLevel: 0,
  generatedAt: ago(0),
};

// ---------------------------------------------------------------------------------------------
// Candidates
// ---------------------------------------------------------------------------------------------

function buildInvites(): MockInvite[] {
  // Shared session summaries, reused by the events below.
  const riley1 = session('9a2e6d10', 'interview/search-ui', 66, { prompts: 18 });
  const riley2 = session('f3b7c822', 'interview/search-ui', 65, { prompts: 11, subagents: 1 });
  const noah1 = session('3e9a0c57', 'interview/etl-job', 396, { prompts: 26, findings: 1 });
  const ellen1 = session('5b8e2f90', 'interview/churn-model', 14, { prompts: 21 });
  const ellen2 = session('a41c7d3e', 'interview/churn-model', 13, { prompts: 8, pathFlags: 1 });
  const dev1 = session('e7a30b5c', 'interview/deploy-queue', 55, { prompts: 33, subagents: 2 });
  const ava1 = session('b2d47a90', 'interview/feature-store', 3096, { prompts: 14 });
  const ava2 = session('07fe5c1b', 'interview/feature-store', 3095, { prompts: 9 });
  const ava3 = session('61c8e3f2', 'interview/feature-store', 3082, { prompts: 30, subagents: 1, uploadCount: 2 });
  const priya1 = session('4c7e1a92', 'interview/auth-service', 190, { prompts: 24, findings: 1 });
  const priya2 = session('d05b83f6', 'interview/auth-service', 186, { prompts: 10 });
  const alex1 = session('0c3a77d1', 'side/blog', 2889, { prompts: 9 });
  const alex2 = session('4f1c9e2a', 'interview/rate-limiter', 2890, { prompts: 23, subagents: 1, findings: 4, pathFlags: 2 });
  const sam1 = session('a7e2c915', 'interview/rate-limiter', 12950, { prompts: 31 });
  const mei1 = session('5d0b8f33', 'interview/todo-api', 15986, { prompts: 27, findings: 2, uploadCount: 2 });
  const mei2 = session('e93a41c7', 'interview/todo-api', 15985, { prompts: 12, findings: 1 });
  const jordan1 = session('c41f7a08', 'interview/job-queue', 18885, { prompts: 35, subagents: 2, pathFlags: 3 });
  const pablo1 = session('2f6b0d84', 'interview/payments-api', 6985, { prompts: 16 });

  return [
    // Invited: nothing has happened yet.
    makeInvite({
      // No name yet: the downloads page (/start/claude-code?code=INV-5RTB-3MKD) asks for it first.
      id: ID.henrik, code: 'INV-5RTB-3MKD', candidateEmail: 'henrik.dahl@example.com', candidateName: null,
      role: 'Backend Engineer', campaignId: CAMPAIGN_ID.backend, status: 'pending', createdAt: ago(90),
      events: [ev(90, 'invite_created', { role: 'Backend Engineer' })],
    }),

    // Opened the plugin, has not accepted the terms yet.
    makeInvite({
      id: ID.omar, code: 'INV-4HMR-8TWC', candidateEmail: 'omar.haddad@example.com', candidateName: 'Omar Haddad',
      role: 'Platform Engineer', campaignId: CAMPAIGN_ID.platform, status: 'pending', createdAt: ago(1500), openedAt: ago(35),
      events: [ev(1500, 'invite_created', { role: 'Platform Engineer' }), opened(35)],
    }),

    // Accepted the terms; the one upload was too large.
    makeInvite({
      id: ID.jun, code: 'INV-8JTK-3WQD', candidateEmail: 'jun.park@example.com', candidateName: 'Jun Park',
      role: 'Frontend Engineer', campaignId: CAMPAIGN_ID.frontend, status: 'accepted', createdAt: ago(2000), openedAt: ago(240), acceptedAt: ago(238),
      consents: [consent(238)],
      events: [
        ev(2000, 'invite_created', { role: 'Frontend Engineer' }),
        opened(240),
        accepted(238),
        ev(236, 'upload_rejected', { sessionId: '7d1e93b0', parentSessionId: null, status: 413, reason: 'too_large' }),
      ],
    }),

    // Shared two sessions; a third couldn't be cleaned safely.
    makeInvite({
      id: ID.riley, code: 'INV-2KJV-5TYG', candidateEmail: 'riley.chen@example.com', candidateName: 'Riley Chen',
      role: 'Frontend Engineer', campaignId: CAMPAIGN_ID.frontend, status: 'accepted', createdAt: ago(3000), openedAt: ago(70), acceptedAt: ago(68),
      consents: [consent(68)], sessions: [riley1, riley2],
      events: [
        ev(3000, 'invite_created', { role: 'Frontend Engineer' }),
        opened(70),
        accepted(68),
        stored(riley1, 66, 412),
        stored(riley2, 65, 233),
        ev(64, 'upload_rejected', { sessionId: 'c06d2a71', parentSessionId: null, status: 500, reason: 'redaction_failed' }),
      ],
    }),

    // Analysing, stuck: queued for hours (the job was lost), so Retry is offered.
    makeInvite({
      id: ID.noah, code: 'INV-7MZA-3HWP', candidateEmail: 'noah.garcia@example.com', candidateName: 'Noah Garcia',
      role: 'Data Engineer', campaignId: CAMPAIGN_ID.data, status: 'completed', createdAt: ago(4300), openedAt: ago(400), acceptedAt: ago(398),
      completedAt: ago(395), consents: [consent(398)], sessions: [noah1],
      events: [
        ev(4300, 'invite_created', { role: 'Data Engineer' }),
        opened(400),
        accepted(398),
        stored(noah1, 396, 538),
        ev(395, 'submitted', { sessions: 1 }),
        ev(394.5, 'analysis_queued'),
      ],
      reportRow: openRow('queued', 394.5),
      pendingReport: REPORT_NOAH,
    }),

    // Analysing: queued a few minutes ago.
    makeInvite({
      id: ID.ellen, code: 'INV-4CXN-8RPF', candidateEmail: 'ellen.cho@example.com', candidateName: 'Ellen Cho',
      role: 'Data Engineer', campaignId: CAMPAIGN_ID.data, status: 'completed', createdAt: ago(3500), openedAt: ago(10), acceptedAt: ago(9),
      completedAt: ago(4), consents: [consent(9)], sessions: [{ ...ellen1, receivedAt: ago(7) }, { ...ellen2, receivedAt: ago(6) }],
      events: [
        ev(3500, 'invite_created', { role: 'Data Engineer' }),
        opened(10),
        accepted(9),
        stored(ellen1, 7, 377),
        stored(ellen2, 6, 129),
        ev(4, 'submitted', { sessions: 2 }),
        ev(3.5, 'analysis_queued'),
      ],
      reportRow: openRow('queued', 3.5),
    }),

    // Analysing: running.
    makeInvite({
      id: ID.dev, code: 'INV-6GZD-2MLS', candidateEmail: 'dev.mehta@example.com', candidateName: 'Dev Mehta',
      role: 'Platform Engineer', campaignId: CAMPAIGN_ID.platform, status: 'completed', createdAt: ago(5000), openedAt: ago(60), acceptedAt: ago(58),
      completedAt: ago(54), consents: [consent(58)], sessions: [dev1],
      events: [
        ev(5000, 'invite_created', { role: 'Platform Engineer' }),
        opened(60),
        accepted(58),
        stored(dev1, 55, 806),
        ev(54, 'submitted', { sessions: 1 }),
        ev(53.5, 'analysis_queued'),
        ev(6, 'analysis_started'),
      ],
      reportRow: openRow('running', 6),
      pendingReport: REPORT_DEV,
    }),

    // Failed and retryable: the first try came back unusable; the retry hit a busy service.
    makeInvite({
      id: ID.ava, code: 'INV-9BSE-6QNC', candidateEmail: 'ava.patel@example.com', candidateName: 'Ava Patel',
      role: 'Data Engineer', campaignId: CAMPAIGN_ID.data, status: 'completed', createdAt: ago(8000), openedAt: ago(3100), acceptedAt: ago(3098),
      completedAt: ago(3080), consents: [consent(3098)], sessions: [ava1, ava2, ava3],
      events: [
        ev(8000, 'invite_created', { role: 'Data Engineer' }),
        opened(3100),
        accepted(3098),
        stored(ava1, 3096, 301),
        stored(ava2, 3095, 188),
        stored(ava3, 3094, 690, { uploadCount: 1 }),
        stored(ava3, 3082, 731, { uploadCount: 2 }),
        ev(3080, 'submitted', { sessions: 3 }),
        ev(3079.5, 'analysis_queued'),
        ev(3079, 'analysis_started'),
        ev(3070, 'analysis_failed', { errorClass: 'llm_invalid_output' }),
        ev(42, 'analysis_queued', { retry: true }),
        ev(41.5, 'analysis_started'),
        ev(40, 'analysis_failed', { errorClass: 'llm_rate_limited' }),
      ],
      reportRow: openRow('failed', 40, 'llm_rate_limited'),
      pendingReport: REPORT_AVA,
    }),

    // Failed, not retryable: the evaluation service isn't set up.
    makeInvite({
      id: ID.priya, code: 'INV-3QWT-7KVA', candidateEmail: 'priya.raman@example.com', candidateName: 'Priya Raman',
      role: 'Backend Engineer', campaignId: CAMPAIGN_ID.backend, status: 'completed', createdAt: ago(2600), openedAt: ago(200), acceptedAt: ago(198),
      completedAt: ago(184), consents: [consent(198)], sessions: [priya1, priya2],
      events: [
        ev(2600, 'invite_created', { role: 'Backend Engineer' }),
        opened(200),
        accepted(198),
        stored(priya1, 190, 455),
        stored(priya2, 186, 170),
        ev(184, 'submitted', { sessions: 2 }),
        ev(183.5, 'analysis_queued'),
        ev(183, 'analysis_failed', { errorClass: 'llm_not_configured' }),
      ],
      reportRow: openRow('failed', 183, 'llm_not_configured'),
    }),

    // Report ready: red secrets, isolation violated.
    makeInvite({
      id: ID.alex, code: 'INV-7K2Q-9XPA', candidateEmail: 'alex.morgan@example.com', candidateName: 'Alex Morgan',
      role: 'Backend Engineer', campaignId: CAMPAIGN_ID.backend, status: 'completed', createdAt: ago(5760), openedAt: ago(2900), acceptedAt: ago(2895),
      completedAt: ago(2888), consents: [consent(2895)], sessions: [alex1, alex2],
      events: [
        ev(5760, 'invite_created', { role: 'Backend Engineer' }),
        opened(2900),
        accepted(2895),
        stored(alex2, 2890, 215),
        stored(alex1, 2889, 60),
        ev(2888, 'submitted', { sessions: 2 }),
        ev(2887.5, 'analysis_queued'),
        ev(2887, 'analysis_started'),
        ev(2880, 'analysis_done', { model: MODEL }),
      ],
      reportRow: doneRow(REPORT_ALEX, 2880),
    }),

    // Report ready: strong.
    makeInvite({
      id: ID.sam, code: 'INV-8WQE-4NHB', candidateEmail: 'sam.whitfield@example.com', candidateName: 'Sam Whitfield',
      role: 'Backend Engineer', status: 'completed', createdAt: ago(15000), openedAt: ago(13200), acceptedAt: ago(13190),
      completedAt: ago(12948), consents: [consent(13190)], sessions: [sam1],
      events: [
        ev(15000, 'invite_created', { role: 'Backend Engineer' }),
        opened(13200),
        accepted(13190),
        stored(sam1, 12950, 281),
        ev(12948, 'submitted', { sessions: 1 }),
        ev(12947.5, 'analysis_queued'),
        ev(12947, 'analysis_started'),
        ev(12940, 'analysis_done', { model: MODEL }),
      ],
      reportRow: doneRow(REPORT_SAM, 12940),
    }),

    // Report ready: amber. One session was shared twice. Not selected.
    makeInvite({
      id: ID.mei, code: 'INV-6PLD-7CRX', candidateEmail: 'mei.tan@example.com', candidateName: 'Mei Tan',
      role: 'Full-stack Engineer', status: 'completed', createdAt: ago(20000), openedAt: ago(17400), acceptedAt: ago(17390),
      completedAt: ago(15980), consents: [consent(17390)], sessions: [mei1, mei2],
      events: [
        ev(20000, 'invite_created', { role: 'Full-stack Engineer' }),
        opened(17400),
        accepted(17390),
        stored(mei1, 17195, 230, { uploadCount: 1 }),
        stored(mei1, 15986, 242, { uploadCount: 2 }),
        stored(mei2, 15985, 104),
        ev(15980, 'submitted', { sessions: 2 }),
        ev(15979.5, 'analysis_queued'),
        ev(15979, 'analysis_started'),
        ev(15970, 'analysis_done', { model: MODEL }),
        ev(14500, 'decision_made', { decision: 'rejected' }),
      ],
      reportRow: doneRow(REPORT_MEI, 15970),
      decision: 'rejected',
      decidedAt: ago(14500),
    }),

    // Report ready: no secrets, but work outside the project. Moving forward.
    makeInvite({
      id: ID.jordan, code: 'INV-3DFN-6YBE', candidateEmail: 'jordan.lee@example.com', candidateName: 'Jordan Lee',
      role: 'Platform Engineer', campaignId: CAMPAIGN_ID.platform, status: 'completed', createdAt: ago(21500), openedAt: ago(21300), acceptedAt: ago(21290),
      completedAt: ago(18884), consents: [consent(21290)], sessions: [jordan1],
      events: [
        ev(21500, 'invite_created', { role: 'Platform Engineer' }),
        opened(21300),
        accepted(21290),
        stored(jordan1, 18885, 311),
        ev(18884, 'submitted', { sessions: 1 }),
        ev(18883.5, 'analysis_queued'),
        ev(18883, 'analysis_started'),
        ev(18875, 'analysis_done', { model: MODEL }),
        ev(17000, 'decision_made', { decision: 'accepted' }),
      ],
      reportRow: doneRow(REPORT_JORDAN, 18875),
      decision: 'accepted',
      decidedAt: ago(17000),
    }),

    // Expired: opened the plugin once with an old build, never accepted.
    makeInvite({
      id: ID.kim, code: 'INV-9GVL-2SJU', candidateEmail: 'kim.nguyen@example.com', candidateName: 'Kim Nguyen',
      role: 'Data Engineer', campaignId: CAMPAIGN_ID.data, status: 'expired', createdAt: ago(30240), openedAt: ago(25000),
      events: [ev(30240, 'invite_created', { role: 'Data Engineer' }), ev(25000, 'invite_opened', { pluginVersion: null })],
    }),

    // Revoked after one session was shared; a later upload was refused.
    makeInvite({
      id: ID.pablo, code: 'INV-6HXR-4BMT', candidateEmail: 'pablo.ruiz@example.com', candidateName: 'Pablo Ruiz',
      role: 'Backend Engineer', campaignId: CAMPAIGN_ID.backend, status: 'revoked', createdAt: ago(8640), openedAt: ago(7000), acceptedAt: ago(6990),
      revokedAt: ago(6000), consents: [consent(6990)], sessions: [pablo1],
      events: [
        ev(8640, 'invite_created', { role: 'Backend Engineer' }),
        opened(7000),
        accepted(6990),
        stored(pablo1, 6985, 198),
        ev(6000, 'invite_revoked'),
        ev(5990, 'upload_rejected', { sessionId: '8a3c51e7', parentSessionId: null, status: 409, reason: 'invite_revoked' }),
      ],
    }),
  ];
}

export const INVITES: MockInvite[] = buildInvites();

// Every event gets an id: a string of digits that increases over time (spec §7.3).
let nextEventId = 1001;
INVITES.flatMap((inv) => inv.events)
  .sort((a, b) => a.at.localeCompare(b.at))
  .forEach((e) => {
    e.id = String(nextEventId++);
  });

// Adds an event with the next id (create, revoke, retry and the demo ticker use it).
export function pushEvent(inv: MockInvite, kind: EventKind, detail: Record<string, unknown> = {}, at = new Date().toISOString()) {
  inv.events.push({ id: String(nextEventId++), at, kind, detail });
}

export const findInvite = (id: string) => INVITES.find((inv) => inv.id === id);
export const findInviteByCode = (code: string) => INVITES.find((inv) => inv.code === code);
