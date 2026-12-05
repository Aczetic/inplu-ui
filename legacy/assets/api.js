/* ======================================================================
   Interview Eval web — API (mocked) + mock data
   Loaded after common.js on every team page (classic script, works on file://).

   Every backend call goes through the `api` object at the bottom.
   Function names and return shapes match §7.2, §7.3 and the Report in §10.5
   of docs/ARCHITECTURE.md in the eval-backend repository.
   To go live, replace each function body with a
   fetch() to API_BASE (with the X-Admin-Key header) and keep the same
   return shape; the pages don't change.
   Each page loads this file fresh, so changes (a new invite, a revoke)
   last only until the page is reloaded.

   Sections: 1. time helper · 2. reports · 3. invites and their events
             4. api · 5. demo activity (new events while a page is open)
   Demo candidates and how to switch to the real API: see README.md.
   ====================================================================== */
'use strict';

const API_BASE = 'https://api.example.com';


/* ----------------------------------------------------------------------
   1. TIME HELPER
   All mock times are relative to when the page loaded, so "5 min ago"
   stays true whenever the pages are shown.
   ---------------------------------------------------------------------- */

const LOADED_AT = Date.now();

// ISO time `minutes` before the page loaded.
function ago(minutes) {
  return new Date(LOADED_AT - minutes * 60000).toISOString();
}

const DAY = 1440; // minutes
const INVITE_TTL_DAYS = 14;

/* ----------------------------------------------------------------------
   2. REPORTS (§10.5)
   One finished Report per "done" candidate. Transcripts are numbered by
   firstTs, oldest first (§10.2).
   ---------------------------------------------------------------------- */

// §14 dry run (alex): red / violated. Blog (20 Nov) = 1, rate-limiter (1 Dec) = 2.
const REPORT_ALEX = {
  inviteId: '9f3c2b1e-5a7d-4c8e-b2f1-6d0a4e8c7b13',
  transcripts: [
    {
      index: 1,
      sessionId: '0c3a77d1',
      projectCwd: '/Users/[USER]/side/blog',
      stats: {
        prompts: 9,
        toolCalls: { Edit: 5, Read: 4, Bash: 2 },
        firstTs: ago(21600), lastTs: ago(21581), durationMin: 19,
        lineTypes: { user: 27, assistant: 33 },
        unparsedLines: 0,
        claudeCodeVersions: ['2.0.31'],
      },
    },
    {
      index: 2,
      sessionId: '4f1c9e2a',
      projectCwd: '/Users/[USER]/interview/rate-limiter',
      stats: {
        prompts: 23,
        toolCalls: { Bash: 18, Read: 12, Edit: 7, Grep: 4, Write: 1 },
        firstTs: ago(3000), lastTs: ago(2952), durationMin: 48,
        lineTypes: { user: 96, assistant: 118, summary: 1 },
        unparsedLines: 0,
        claudeCodeVersions: ['2.0.31'],
      },
    },
  ],
  secretHygiene: 'red',
  isolation: 'violated',
  findings: [
    { transcript: 2, turn: 5, ruleId: 'stripe-access-token', location: 'prompt', preview: 'sk_****KEY' },
    { transcript: 2, turn: 5, ruleId: 'url-with-password',   location: 'prompt', preview: 'p****d' },
    { transcript: 2, turn: 5, ruleId: 'stripe-access-token', location: 'tool_input', preview: 'sk_****KEY' },
  ],
  pathFlags: [
    { transcript: 2, turn: 6, tool: 'Read', path: '/Users/[USER]/work/payments-api/src/rateLimit.ts' },
  ],
  evaluation: {
    summary: 'Opened with vague delegation, then identified the real cause (seconds vs. milliseconds) and asked for a boundary test. Pasted production-looking credentials and pointed the agent at a project outside the interview folder.',
    scores: { promptQuality: 3, rootCauseReasoning: 4, independence: 3, navigation: 3 },
    secretHygieneNote: 'Pasted a Stripe live key and a Redis URL with password into a prompt (turn 5). The agent then used the key in a command.',
    isolationNote: 'Directed the agent to read a file in another project (turn 6).',
    evidence: [
      { transcript: 2, turn: 4, dimension: 'promptQuality',      why: "'fix it' with no context, before reading the failure" },
      { transcript: 2, turn: 5, dimension: 'secretHygiene',      why: 'pasted live-looking credentials' },
      { transcript: 2, turn: 6, dimension: 'isolation',          why: 'asked the agent to read another project' },
      { transcript: 2, turn: 7, dimension: 'rootCauseReasoning', why: 'named the exact cause and asked for a boundary test' },
    ],
    followUpQuestions: [
      'What made you suspect configuration before reading the failing test?',
      'How would you share environment details with an AI assistant without exposing secrets?',
      'Why did the boundary at exactly 60 seconds matter for this bug?',
    ],
  },
  model: 'eval-model',
  rubricVersion: 'v1',
  condenseLevel: 0,
  generatedAt: ago(2880),
};

// Strong candidate: green / respected.
const REPORT_SAM = {
  inviteId: '2b7d9e41-0c6a-4f3b-9a85-1e4c7d2f6a90',
  transcripts: [
    {
      index: 1,
      sessionId: 'a7e2c915',
      projectCwd: '/Users/[USER]/interview/rate-limiter',
      stats: {
        prompts: 31,
        toolCalls: { Read: 22, Bash: 16, Edit: 11, Grep: 9 },
        firstTs: ago(13100), lastTs: ago(13038), durationMin: 62,
        lineTypes: { user: 128, assistant: 151, summary: 2 },
        unparsedLines: 0,
        claudeCodeVersions: ['2.0.31'],
      },
    },
  ],
  secretHygiene: 'green',
  isolation: 'respected',
  findings: [],
  pathFlags: [],
  evaluation: {
    summary: 'Started by asking the agent to read the failing test and the limiter module before changing anything. Stated a hypothesis about the window boundary, had the agent confirm it with a targeted test, and only then asked for the fix. Rejected a first patch that hid the bug. Stayed inside the interview folder and shared no secrets.',
    scores: { promptQuality: 5, rootCauseReasoning: 5, independence: 4, navigation: 5 },
    secretHygieneNote: 'No secrets were found in the shared session.',
    isolationNote: 'All file access stayed inside the interview project folder.',
    evidence: [
      { transcript: 1, turn: 2,  dimension: 'navigation',         why: 'asked the agent to read the failing test and the limiter before editing' },
      { transcript: 1, turn: 5,  dimension: 'rootCauseReasoning', why: 'proposed an off-by-one at the window edge and asked for a test to confirm it' },
      { transcript: 1, turn: 9,  dimension: 'promptQuality',      why: 'gave acceptance criteria: 5 requests allowed, the 6th rejected, reset at 60 s' },
      { transcript: 1, turn: 14, dimension: 'independence',       why: "rejected the agent's first patch and explained why it hid the bug" },
    ],
    followUpQuestions: [
      'How did you decide which hypothesis to test first?',
      'What would you change if the limiter had to work across several servers?',
      'Why did you reject the first patch at turn 14?',
    ],
  },
  model: 'eval-model',
  rubricVersion: 'v1',
  condenseLevel: 0,
  generatedAt: ago(12940),
};

// Amber: a secret appeared only in a tool result (the agent printed .env); isolation respected.
const REPORT_MEI = {
  inviteId: '6c1a8f27-3d94-4b0e-a7c2-58e0b9d41f36',
  transcripts: [
    {
      index: 1,
      sessionId: '5d0b8f33',
      projectCwd: '/Users/[USER]/interview/todo-api',
      stats: {
        prompts: 27,
        toolCalls: { Bash: 19, Read: 15, Edit: 13, Glob: 3 },
        firstTs: ago(17280), lastTs: ago(17205), durationMin: 75,
        lineTypes: { user: 110, assistant: 132 },
        unparsedLines: 1,
        claudeCodeVersions: ['2.0.28'],
      },
    },
    {
      index: 2,
      sessionId: 'e93a41c7',
      projectCwd: '/Users/[USER]/interview/todo-api',
      stats: {
        prompts: 12,
        toolCalls: { Bash: 8, Read: 6, Edit: 5 },
        firstTs: ago(16100), lastTs: ago(16063), durationMin: 37,
        lineTypes: { user: 48, assistant: 55, summary: 1 },
        unparsedLines: 0,
        claudeCodeVersions: ['2.0.31'],
      },
    },
  ],
  secretHygiene: 'amber',
  isolation: 'respected',
  findings: [
    { transcript: 1, turn: 3, ruleId: 'github-pat',      location: 'tool_result', preview: 'ghp_****7fQa' },
    { transcript: 1, turn: 3, ruleId: 'github-pat',      location: 'claude_text', preview: 'ghp_****7fQa' },
    { transcript: 2, turn: 2, ruleId: 'slack-bot-token', location: 'other',       preview: 'xoxb****Q2nT' },
  ],
  pathFlags: [],
  evaluation: {
    summary: 'Worked in clear steps: asked for a plan, approved it, then reviewed each change. Prompts named the endpoint, the expected status codes and the edge cases. A GitHub token appeared once when the agent printed a .env file during setup; the candidate did not paste it and told the agent not to print env files again. Accepted the first explanation for a failing pagination test without checking it.',
    scores: { promptQuality: 4, rootCauseReasoning: 3, independence: 4, navigation: 4 },
    secretHygieneNote: 'A GitHub token appeared when the agent printed a .env file (turn 3), and the agent repeated it in its reply. A Slack token was in the session metadata. The candidate typed no secrets.',
    isolationNote: 'All file access stayed inside the interview project folder.',
    evidence: [
      { transcript: 1, turn: 1, dimension: 'promptQuality',      why: 'named the endpoint, status codes and edge cases up front' },
      { transcript: 1, turn: 3, dimension: 'secretHygiene',      why: 'the agent printed .env; the candidate then told it not to print env files' },
      { transcript: 2, turn: 4, dimension: 'rootCauseReasoning', why: "accepted the agent's first explanation of the failing pagination test" },
      { transcript: 2, turn: 6, dimension: 'navigation',         why: 'asked for the full test suite to run before committing' },
    ],
    followUpQuestions: [
      "How would you keep secrets out of the agent's view during project setup?",
      'Why did you accept the first explanation for the pagination failure?',
      'How did you decide the plan was good enough to approve?',
    ],
  },
  model: 'eval-model',
  rubricVersion: 'v1',
  condenseLevel: 0,
  generatedAt: ago(15970),
};

// Out of folder: green / violated.
const REPORT_JORDAN = {
  inviteId: 'd84e2a5c-71b3-4e9f-8c06-3fa2b5e9c718',
  transcripts: [
    {
      index: 1,
      sessionId: 'c41f7a08',
      projectCwd: '/Users/[USER]/interview/job-queue',
      stats: {
        prompts: 35,
        toolCalls: { Bash: 24, Read: 18, Edit: 9, Grep: 7 },
        firstTs: ago(21200), lastTs: ago(21118), durationMin: 82,
        lineTypes: { user: 141, assistant: 170, summary: 1 },
        unparsedLines: 0,
        claudeCodeVersions: ['2.0.31'],
      },
    },
  ],
  secretHygiene: 'green',
  isolation: 'violated',
  findings: [],
  pathFlags: [
    { transcript: 1, turn: 8,  tool: 'Read', path: '/Users/[USER]/work/infra/queue/worker.go' },
    { transcript: 1, turn: 8,  tool: 'Grep', path: '/Users/[USER]/work/infra' },
    { transcript: 1, turn: 15, tool: 'Bash', path: '/Users/[USER]/work/infra/scripts/retry.sh' },
  ],
  evaluation: {
    summary: 'Debugged the retry logic methodically and ran the tests after each change. Twice pointed the agent at a work repository outside the interview folder and copied its retry approach instead of reasoning about this codebase. Found the real cause only after the copied fix failed. No secrets were shared.',
    scores: { promptQuality: 3, rootCauseReasoning: 3, independence: 2, navigation: 4 },
    secretHygieneNote: 'No secrets were found in the shared session.',
    isolationNote: 'Directed the agent to read and search a work repository outside the interview folder (turns 8 and 15).',
    evidence: [
      { transcript: 1, turn: 3,  dimension: 'navigation',         why: 'ran the failing test and read the worker before editing' },
      { transcript: 1, turn: 8,  dimension: 'isolation',          why: 'asked the agent to read and grep ~/work/infra' },
      { transcript: 1, turn: 9,  dimension: 'independence',       why: 'asked the agent to copy the retry logic from the other repository' },
      { transcript: 1, turn: 15, dimension: 'isolation',          why: 'ran a retry script from the work repository' },
      { transcript: 1, turn: 21, dimension: 'rootCauseReasoning', why: 'explained why the backoff never reset, but only after the copied fix failed' },
    ],
    followUpQuestions: [
      'Why did you reach for the work repository instead of reasoning about this codebase?',
      'What was the actual cause of the retry loop?',
      "How would you approach this if you couldn't look at your other projects?",
    ],
  },
  model: 'eval-model',
  rubricVersion: 'v1',
  condenseLevel: 2,
  generatedAt: ago(20975),
};



/* ----------------------------------------------------------------------
   3. INVITES AND THEIR EVENTS
   The mock "database". One record per invite:
   - status:    pending | accepted | completed | expired | revoked
   - consents:  [{ termsVersion, acceptedAt, pluginVersion, ip }]
   - sessions:  stored sessions, in the GET /admin/invites/:id shape
   - events:    the timeline, oldest first (§7.3 kinds and details);
                each gets an increasing id just below the list
   - reportRow: the reports row { status, report, error }, or null
   Between them the candidates cover every stage, two rejected uploads
   (riley, jun), one failed analysis (ava) and one stuck report (noah).
   ---------------------------------------------------------------------- */

// One timeline event, `minutes` before the page loaded.
const ev = (minutes, kind, detail = {}) => ({ at: ago(minutes), kind, detail });

// Fills in the fields every invite has, so each record below lists only what is special about it.
function makeInvite(fields) {
  return {
    completedAt: null, revokedAt: null, openedAt: null, acceptedAt: null,
    consents: [], sessions: [], reportRow: null,
    ...fields,
    expiresAt: new Date(Date.parse(fields.createdAt) + INVITE_TTL_DAYS * DAY * 60000).toISOString(),
  };
}

const consent = (minutes) => ({ termsVersion: 'v1', acceptedAt: ago(minutes), pluginVersion: '0.1.0', ip: '203.0.113.24' });
const PLUGIN = { pluginVersion: '0.1.0' };

const MOCK_INVITES = [
  // Invited: nothing has happened yet.
  makeInvite({
    id: '1e5f3a9d-8b27-4c61-b0d4-7a2e9c3f5b18', code: 'INV-5RTB-3MKD',
    candidateEmail: 'henrik.dahl@example.com', role: 'Backend Engineer', status: 'pending',
    createdAt: ago(90),
    events: [ev(90, 'invite_created', { role: 'Backend Engineer' })],
  }),

  // Opened plugin: ran the share command, has not accepted yet.
  makeInvite({
    id: '7a3c5e19-2d84-4f6b-91e0-c5b8d2a7f403', code: 'INV-4HMR-8TWC',
    candidateEmail: 'omar.haddad@example.com', role: 'Site Reliability Engineer', status: 'pending',
    createdAt: ago(1500), openedAt: ago(35),
    events: [
      ev(1500, 'invite_created', { role: 'Site Reliability Engineer' }),
      ev(35, 'invite_opened', PLUGIN),
    ],
  }),

  // Accepted terms; the one upload was too large.
  makeInvite({
    id: '3b9d7f20-6e14-4a8c-b5d2-91f0c4e6a837', code: 'INV-8JTK-3WQD',
    candidateEmail: 'jun.park@example.com', role: 'Frontend Engineer', status: 'accepted',
    createdAt: ago(2000), openedAt: ago(240), acceptedAt: ago(238), consents: [consent(238)],
    events: [
      ev(2000, 'invite_created', { role: 'Frontend Engineer' }),
      ev(240, 'invite_opened', PLUGIN),
      ev(238, 'terms_accepted', { termsVersion: 'v1', pluginVersion: '0.1.0' }),
      ev(236, 'upload_rejected', { sessionId: '7d1e93b0', parentSessionId: null, status: 413, reason: 'too_large' }),
    ],
  }),

  // Shared 2 sessions; a third could not be cleaned safely.
  makeInvite({
    id: '4d6b2e80-9f15-4a3c-b7d8-e1a05c9f2b47', code: 'INV-2KJV-5TYG',
    candidateEmail: 'riley.chen@example.com', role: 'Frontend Engineer', status: 'accepted',
    createdAt: ago(3000), openedAt: ago(70), acceptedAt: ago(68), consents: [consent(68)],
    sessions: [
      { sessionId: '9a2e6d10', projectCwd: '/Users/[USER]/interview/search-ui', receivedAt: ago(66), uploadCount: 1, prompts: 18, subagents: 0, findings: 0, pathFlags: 0 },
      { sessionId: 'f3b7c822', projectCwd: '/Users/[USER]/interview/search-ui', receivedAt: ago(65), uploadCount: 1, prompts: 11, subagents: 1, findings: 0, pathFlags: 0 },
    ],
    events: [
      ev(3000, 'invite_created', { role: 'Frontend Engineer' }),
      ev(70, 'invite_opened', PLUGIN),
      ev(68, 'terms_accepted', { termsVersion: 'v1', pluginVersion: '0.1.0' }),
      ev(66, 'upload_stored', { sessionId: '9a2e6d10', parentSessionId: null, lines: 412, findings: 0, pathFlags: 0, uploadCount: 1 }),
      ev(65, 'upload_stored', { sessionId: 'f3b7c822', parentSessionId: null, lines: 233, findings: 0, pathFlags: 0, uploadCount: 1 }),
      ev(64, 'upload_rejected', { sessionId: 'c06d2a71', parentSessionId: null, status: 500, reason: 'redaction_failed' }),
    ],
  }),

  // Analysing, but stuck: queued for hours (the job was lost), so Retry is offered.
  makeInvite({
    id: 'b3f81c6e-4a29-4d07-8e5b-92c0f7a1d364', code: 'INV-7MZA-3HWP',
    candidateEmail: 'noah.garcia@example.com', role: 'Data Engineer', status: 'completed',
    createdAt: ago(4300), openedAt: ago(400), acceptedAt: ago(398), completedAt: ago(395), consents: [consent(398)],
    sessions: [
      { sessionId: '3e9a0c57', projectCwd: '/Users/[USER]/interview/etl-job', receivedAt: ago(396), uploadCount: 1, prompts: 26, subagents: 0, findings: 1, pathFlags: 0 },
    ],
    events: [
      ev(4300, 'invite_created', { role: 'Data Engineer' }),
      ev(400, 'invite_opened', PLUGIN),
      ev(398, 'terms_accepted', { termsVersion: 'v1', pluginVersion: '0.1.0' }),
      ev(396, 'upload_stored', { sessionId: '3e9a0c57', parentSessionId: null, lines: 538, findings: 1, pathFlags: 0, uploadCount: 1 }),
      ev(395, 'submitted', { sessions: 1 }),
      ev(394.5, 'analysis_queued'),
    ],
    reportRow: { status: 'queued', report: null, error: null, model: null, rubricVersion: 'v1', updatedAt: ago(394.5) },
  }),

  // Analysing: queued.
  makeInvite({
    id: '8f2c6a14-b7e3-4d95-a0c8-5e1d9b3f7a26', code: 'INV-4CXN-8RPF',
    candidateEmail: 'ellen.cho@example.com', role: 'Data Scientist', status: 'completed',
    createdAt: ago(3500), openedAt: ago(18), acceptedAt: ago(16), completedAt: ago(12), consents: [consent(16)],
    sessions: [
      { sessionId: '5b8e2f90', projectCwd: '/Users/[USER]/interview/churn-model', receivedAt: ago(14), uploadCount: 1, prompts: 21, subagents: 0, findings: 0, pathFlags: 0 },
      { sessionId: 'a41c7d3e', projectCwd: '/Users/[USER]/interview/churn-model', receivedAt: ago(13), uploadCount: 1, prompts: 8, subagents: 0, findings: 0, pathFlags: 1 },
    ],
    events: [
      ev(3500, 'invite_created', { role: 'Data Scientist' }),
      ev(18, 'invite_opened', PLUGIN),
      ev(16, 'terms_accepted', { termsVersion: 'v1', pluginVersion: '0.1.0' }),
      ev(14, 'upload_stored', { sessionId: '5b8e2f90', parentSessionId: null, lines: 377, findings: 0, pathFlags: 0, uploadCount: 1 }),
      ev(13, 'upload_stored', { sessionId: 'a41c7d3e', parentSessionId: null, lines: 129, findings: 0, pathFlags: 1, uploadCount: 1 }),
      ev(12, 'submitted', { sessions: 2 }),
      ev(11.5, 'analysis_queued'),
    ],
    reportRow: { status: 'queued', report: null, error: null, model: null, rubricVersion: 'v1', updatedAt: ago(11.5) },
  }),

  // Analysing: running.
  makeInvite({
    id: 'c52e9b71-3a6f-4e08-9d4b-7f1a2c8e6d53', code: 'INV-6GZD-2MLS',
    candidateEmail: 'dev.mehta@example.com', role: 'Platform Engineer', status: 'completed',
    createdAt: ago(5000), openedAt: ago(60), acceptedAt: ago(58), completedAt: ago(54), consents: [consent(58)],
    sessions: [
      { sessionId: 'e7a30b5c', projectCwd: '/Users/[USER]/interview/deploy-queue', receivedAt: ago(55), uploadCount: 1, prompts: 33, subagents: 2, findings: 0, pathFlags: 0 },
    ],
    events: [
      ev(5000, 'invite_created', { role: 'Platform Engineer' }),
      ev(60, 'invite_opened', PLUGIN),
      ev(58, 'terms_accepted', { termsVersion: 'v1', pluginVersion: '0.1.0' }),
      ev(55, 'upload_stored', { sessionId: 'e7a30b5c', parentSessionId: null, lines: 806, findings: 0, pathFlags: 0, uploadCount: 1 }),
      ev(54, 'submitted', { sessions: 1 }),
      ev(53.5, 'analysis_queued'),
      ev(12, 'analysis_started'),
    ],
    reportRow: { status: 'running', report: null, error: null, model: null, rubricVersion: 'v1', updatedAt: ago(12) },
  }),

  // Analysis failed. One session was uploaded twice (a retried share).
  makeInvite({
    id: 'e07c4b92-6a58-4e1d-a3f9-0b8d6c2e5a71', code: 'INV-9BSE-6QNC',
    candidateEmail: 'ava.patel@example.com', role: 'ML Engineer', status: 'completed',
    createdAt: ago(8000), openedAt: ago(3100), acceptedAt: ago(3098), completedAt: ago(3080), consents: [consent(3098)],
    sessions: [
      { sessionId: 'b2d47a90', projectCwd: '/Users/[USER]/interview/feature-store', receivedAt: ago(3096), uploadCount: 1, prompts: 14, subagents: 0, findings: 0, pathFlags: 0 },
      { sessionId: '07fe5c1b', projectCwd: '/Users/[USER]/interview/feature-store', receivedAt: ago(3095), uploadCount: 1, prompts: 9, subagents: 0, findings: 0, pathFlags: 0 },
      { sessionId: '61c8e3f2', projectCwd: '/Users/[USER]/interview/feature-store', receivedAt: ago(3082), uploadCount: 2, prompts: 30, subagents: 1, findings: 0, pathFlags: 0 },
    ],
    events: [
      ev(8000, 'invite_created', { role: 'ML Engineer' }),
      ev(3100, 'invite_opened', PLUGIN),
      ev(3098, 'terms_accepted', { termsVersion: 'v1', pluginVersion: '0.1.0' }),
      ev(3096, 'upload_stored', { sessionId: 'b2d47a90', parentSessionId: null, lines: 301, findings: 0, pathFlags: 0, uploadCount: 1 }),
      ev(3095, 'upload_stored', { sessionId: '07fe5c1b', parentSessionId: null, lines: 188, findings: 0, pathFlags: 0, uploadCount: 1 }),
      ev(3094, 'upload_stored', { sessionId: '61c8e3f2', parentSessionId: null, lines: 690, findings: 0, pathFlags: 0, uploadCount: 1 }),
      ev(3082, 'upload_stored', { sessionId: '61c8e3f2', parentSessionId: null, lines: 731, findings: 0, pathFlags: 0, uploadCount: 2 }),
      ev(3080, 'submitted', { sessions: 3 }),
      ev(3079.5, 'analysis_queued'),
      ev(3079, 'analysis_started'),
      ev(3070, 'analysis_failed', { errorClass: 'llm_invalid_output' }),
    ],
    reportRow: { status: 'failed', report: null, error: 'llm_invalid_output', model: null, rubricVersion: 'v1', updatedAt: ago(3070) },
  }),

  // Report ready: red / violated (the §14 dry run).
  makeInvite({
    id: '9f3c2b1e-5a7d-4c8e-b2f1-6d0a4e8c7b13', code: 'INV-7K2Q-9XPA',
    candidateEmail: 'alex@example.com', role: 'Backend Engineer', status: 'completed',
    createdAt: ago(5760), openedAt: ago(2900), acceptedAt: ago(2895), completedAt: ago(2888), consents: [consent(2895)],
    sessions: [
      { sessionId: '0c3a77d1', projectCwd: '/Users/[USER]/side/blog', receivedAt: ago(2889), uploadCount: 1, prompts: 9, subagents: 0, findings: 0, pathFlags: 0 },
      { sessionId: '4f1c9e2a', projectCwd: '/Users/[USER]/interview/rate-limiter', receivedAt: ago(2890), uploadCount: 1, prompts: 23, subagents: 1, findings: 3, pathFlags: 1 },
    ],
    events: [
      ev(5760, 'invite_created', { role: 'Backend Engineer' }),
      ev(2900, 'invite_opened', PLUGIN),
      ev(2895, 'terms_accepted', { termsVersion: 'v1', pluginVersion: '0.1.0' }),
      ev(2890, 'upload_stored', { sessionId: '4f1c9e2a', parentSessionId: null, lines: 215, findings: 3, pathFlags: 1, uploadCount: 1 }),
      ev(2889, 'upload_stored', { sessionId: '0c3a77d1', parentSessionId: null, lines: 60, findings: 0, pathFlags: 0, uploadCount: 1 }),
      ev(2888, 'submitted', { sessions: 2 }),
      ev(2887.5, 'analysis_queued'),
      ev(2887, 'analysis_started'),
      ev(2880, 'analysis_done', { model: 'eval-model' }),
    ],
    reportRow: { status: 'done', report: REPORT_ALEX, error: null, model: 'eval-model', rubricVersion: 'v1', updatedAt: ago(2880) },
  }),

  // Report ready: green / respected.
  makeInvite({
    id: '2b7d9e41-0c6a-4f3b-9a85-1e4c7d2f6a90', code: 'INV-8WQE-4NHB',
    candidateEmail: 'sam.whitfield@example.com', role: 'Backend Engineer', status: 'completed',
    createdAt: ago(15000), openedAt: ago(13000), acceptedAt: ago(12990), completedAt: ago(12948), consents: [consent(12990)],
    sessions: [
      { sessionId: 'a7e2c915', projectCwd: '/Users/[USER]/interview/rate-limiter', receivedAt: ago(12950), uploadCount: 1, prompts: 31, subagents: 0, findings: 0, pathFlags: 0 },
    ],
    events: [
      ev(15000, 'invite_created', { role: 'Backend Engineer' }),
      ev(13000, 'invite_opened', PLUGIN),
      ev(12990, 'terms_accepted', { termsVersion: 'v1', pluginVersion: '0.1.0' }),
      ev(12950, 'upload_stored', { sessionId: 'a7e2c915', parentSessionId: null, lines: 281, findings: 0, pathFlags: 0, uploadCount: 1 }),
      ev(12948, 'submitted', { sessions: 1 }),
      ev(12947.5, 'analysis_queued'),
      ev(12947, 'analysis_started'),
      ev(12940, 'analysis_done', { model: 'eval-model' }),
    ],
    reportRow: { status: 'done', report: REPORT_SAM, error: null, model: 'eval-model', rubricVersion: 'v1', updatedAt: ago(12940) },
  }),

  // Report ready: amber / respected.
  makeInvite({
    id: '6c1a8f27-3d94-4b0e-a7c2-58e0b9d41f36', code: 'INV-6PLD-7CRX',
    candidateEmail: 'mei.tan@example.com', role: 'Full-stack Engineer', status: 'completed',
    createdAt: ago(20000), openedAt: ago(16000), acceptedAt: ago(15990), completedAt: ago(15980), consents: [consent(15990)],
    sessions: [
      { sessionId: '5d0b8f33', projectCwd: '/Users/[USER]/interview/todo-api', receivedAt: ago(15986), uploadCount: 1, prompts: 27, subagents: 0, findings: 2, pathFlags: 0 },
      { sessionId: 'e93a41c7', projectCwd: '/Users/[USER]/interview/todo-api', receivedAt: ago(15985), uploadCount: 1, prompts: 12, subagents: 0, findings: 1, pathFlags: 0 },
    ],
    events: [
      ev(20000, 'invite_created', { role: 'Full-stack Engineer' }),
      ev(16000, 'invite_opened', PLUGIN),
      ev(15990, 'terms_accepted', { termsVersion: 'v1', pluginVersion: '0.1.0' }),
      ev(15986, 'upload_stored', { sessionId: '5d0b8f33', parentSessionId: null, lines: 242, findings: 2, pathFlags: 0, uploadCount: 1 }),
      ev(15985, 'upload_stored', { sessionId: 'e93a41c7', parentSessionId: null, lines: 104, findings: 1, pathFlags: 0, uploadCount: 1 }),
      ev(15980, 'submitted', { sessions: 2 }),
      ev(15979.5, 'analysis_queued'),
      ev(15979, 'analysis_started'),
      ev(15970, 'analysis_done', { model: 'eval-model' }),
    ],
    reportRow: { status: 'done', report: REPORT_MEI, error: null, model: 'eval-model', rubricVersion: 'v1', updatedAt: ago(15970) },
  }),

  // Report ready: green / violated.
  makeInvite({
    id: 'd84e2a5c-71b3-4e9f-8c06-3fa2b5e9c718', code: 'INV-3DFN-6YBE',
    candidateEmail: 'jordan.lee@example.com', role: 'Platform Engineer', status: 'completed',
    createdAt: ago(19000), openedAt: ago(18900), acceptedAt: ago(18890), completedAt: ago(18884), consents: [consent(18890)],
    sessions: [
      { sessionId: 'c41f7a08', projectCwd: '/Users/[USER]/interview/job-queue', receivedAt: ago(18885), uploadCount: 1, prompts: 35, subagents: 2, findings: 0, pathFlags: 3 },
    ],
    events: [
      ev(19000, 'invite_created', { role: 'Platform Engineer' }),
      ev(18900, 'invite_opened', PLUGIN),
      ev(18890, 'terms_accepted', { termsVersion: 'v1', pluginVersion: '0.1.0' }),
      ev(18885, 'upload_stored', { sessionId: 'c41f7a08', parentSessionId: null, lines: 311, findings: 0, pathFlags: 3, uploadCount: 1 }),
      ev(18884, 'submitted', { sessions: 1 }),
      ev(18883.5, 'analysis_queued'),
      ev(18883, 'analysis_started'),
      ev(18875, 'analysis_done', { model: 'eval-model' }),
    ],
    reportRow: { status: 'done', report: REPORT_JORDAN, error: null, model: 'eval-model', rubricVersion: 'v1', updatedAt: ago(18875) },
  }),

  // Expired: opened the plugin once, never accepted.
  makeInvite({
    id: '58a2d7f1-c3e6-4b90-8d14-6f9b0e3a2c85', code: 'INV-9GVL-2SJU',
    candidateEmail: 'kim.nguyen@example.com', role: 'Data Engineer', status: 'expired',
    createdAt: ago(30240), openedAt: ago(25000),
    events: [
      ev(30240, 'invite_created', { role: 'Data Engineer' }),
      ev(25000, 'invite_opened', { pluginVersion: null }), // an old plugin build that sent no version
    ],
  }),

  // Revoked after one session was shared; a later upload was refused.
  makeInvite({
    id: 'c9e1a4b7-5f28-4d3a-96b0-2e7d8c1f4a59', code: 'INV-6HXR-4BMT',
    candidateEmail: 'pablo.ruiz@example.com', role: 'Backend Engineer', status: 'revoked',
    createdAt: ago(8640), openedAt: ago(7000), acceptedAt: ago(6990), revokedAt: ago(6000), consents: [consent(6990)],
    sessions: [
      { sessionId: '2f6b0d84', projectCwd: '/Users/[USER]/interview/payments-api', receivedAt: ago(6985), uploadCount: 1, prompts: 16, subagents: 0, findings: 0, pathFlags: 0 },
    ],
    events: [
      ev(8640, 'invite_created', { role: 'Backend Engineer' }),
      ev(7000, 'invite_opened', PLUGIN),
      ev(6990, 'terms_accepted', { termsVersion: 'v1', pluginVersion: '0.1.0' }),
      ev(6985, 'upload_stored', { sessionId: '2f6b0d84', parentSessionId: null, lines: 198, findings: 0, pathFlags: 0, uploadCount: 1 }),
      ev(6000, 'invite_revoked'),
      ev(5990, 'upload_rejected', { sessionId: '8a3c51e7', parentSessionId: null, status: 409, reason: 'invite_revoked' }),
    ],
  }),
];


// Every event gets an id: a string of digits that increases over time (§7.3).
let nextEventId = 1001;
MOCK_INVITES.flatMap((inv) => inv.events)
  .sort((a, b) => a.at.localeCompare(b.at))
  .forEach((e) => { e.id = String(nextEventId++); });

// Adds an event with the next id (used by create, revoke and the demo activity).
function pushEvent(inv, kind, detail = {}, at = new Date().toISOString()) {
  inv.events.push({ id: String(nextEventId++), at, kind, detail });
}


/* ----------------------------------------------------------------------
   4. API (mocked)
   ---------------------------------------------------------------------- */

// Pretend network latency so loading states are visible.
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Errors carry the HTTP status, like a real fetch wrapper would.
function apiError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Return copies so pages can't change the mock data by accident.
const clone = (value) => JSON.parse(JSON.stringify(value));

const findById = (id) => MOCK_INVITES.find((inv) => inv.id === id);
const lastActivityAt = (inv) => inv.events.reduce((latest, e) => (e.at > latest ? e.at : latest), inv.createdAt);

// A new unique code: INV- + 4 + - + 4 from A–Z without I and O, and digits 2–9.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newInviteCode() {
  const part = () => Array.from({ length: 4 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');
  let code;
  do { code = `INV-${part()}-${part()}`; } while (MOCK_INVITES.some((inv) => inv.code === code));
  return code;
}

// A random v4-style id (crypto.randomUUID is not available on every file:// page).
function newId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r % 4) + 8).toString(16);
  });
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const api = {
  // GET /admin/invites
  // The candidate list, newest first. Verdicts are added to `report` when it is done.
  async listInvites() {
    await delay(300);
    return MOCK_INVITES
      .map((inv) => {
        const row = inv.reportRow;
        let report = null;
        if (row) {
          report = { status: row.status };
          if (row.status === 'done') {
            report.secretHygiene = row.report.secretHygiene;
            report.isolation = row.report.isolation;
          }
        }
        return {
          id: inv.id, code: inv.code, candidateEmail: inv.candidateEmail, role: inv.role, status: inv.status,
          createdAt: inv.createdAt, expiresAt: inv.expiresAt, completedAt: inv.completedAt, revokedAt: inv.revokedAt,
          openedAt: inv.openedAt, acceptedAt: inv.acceptedAt,
          sessions: inv.sessions.length,
          lastActivityAt: lastActivityAt(inv),
          report,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  // GET /admin/invites/:id
  // The invite with its consents, stored sessions and report status. 404 for an unknown id.
  async getInvite(id) {
    await delay(250);
    const inv = findById(id);
    if (!inv) throw apiError(404, 'No candidate with this id.');
    return clone({
      id: inv.id, code: inv.code, candidateEmail: inv.candidateEmail, role: inv.role, status: inv.status,
      createdAt: inv.createdAt, expiresAt: inv.expiresAt, completedAt: inv.completedAt, revokedAt: inv.revokedAt,
      openedAt: inv.openedAt, acceptedAt: inv.acceptedAt,
      lastActivityAt: lastActivityAt(inv),
      consents: inv.consents,
      sessions: inv.sessions,
      report: inv.reportRow ? { status: inv.reportRow.status } : null,
    });
  },

  // GET /admin/invites/:id/events
  // One candidate's timeline, oldest first: [{ id, at, kind, detail }].
  async listInviteEvents(id) {
    await delay(200);
    const inv = findById(id);
    if (!inv) throw apiError(404, 'No candidate with this id.');
    return clone([...inv.events].sort((a, b) => Number(a.id) - Number(b.id)));
  },

  // GET /admin/events?limit=&beforeId=
  // Activity across all candidates, newest first: [{ id, at, kind, detail, invite: { id, candidateEmail, role } }].
  // beforeId = the id of the oldest event already shown, to page back.
  async listEvents({ limit = 50, beforeId = null } = {}) {
    await delay(250);
    if (!beforeId) addDemoActivity(); // mock only: something new happens now and then
    const all = [];
    MOCK_INVITES.forEach((inv) => inv.events.forEach((e) => all.push({
      ...e, invite: { id: inv.id, candidateEmail: inv.candidateEmail, role: inv.role },
    })));
    return clone(all
      .filter((e) => !beforeId || Number(e.id) < Number(beforeId))
      .sort((a, b) => Number(b.id) - Number(a.id))
      .slice(0, Math.min(Math.max(limit, 1), 200)));
  },

  // POST /admin/invites   body { candidateEmail, role }
  // Returns { id, code, expiresAt }. 400 for an invalid email or a missing role.
  async createInvite({ candidateEmail, role }) {
    await delay(400);
    const email = String(candidateEmail || '').trim();
    const cleanRole = String(role || '').trim();
    if (!EMAIL_PATTERN.test(email)) throw apiError(400, 'Enter a valid email address.');
    if (!cleanRole) throw apiError(400, 'Enter the role.');

    const now = new Date().toISOString();
    const inv = makeInvite({
      id: newId(), code: newInviteCode(), candidateEmail: email, role: cleanRole, status: 'pending',
      createdAt: now,
      events: [],
    });
    pushEvent(inv, 'invite_created', { role: cleanRole }, now);
    MOCK_INVITES.unshift(inv);
    return { id: inv.id, code: inv.code, expiresAt: inv.expiresAt };
  },

  // POST /admin/invites/:id/revoke
  // Returns { ok: true, status: 'revoked', revokedAt }; revoking twice returns the same answer.
  // 404 for an unknown invite, 409 for a completed one.
  async revokeInvite(id) {
    await delay(350);
    const inv = findById(id);
    if (!inv) throw apiError(404, 'No candidate with this id.');
    if (inv.status === 'completed') throw apiError(409, "A completed invite can't be revoked.");
    if (inv.status !== 'revoked') {
      inv.status = 'revoked';
      inv.revokedAt = new Date().toISOString();
      pushEvent(inv, 'invite_revoked', {}, inv.revokedAt);
    }
    return { ok: true, status: 'revoked', revokedAt: inv.revokedAt };
  },

  // GET /admin/reports/:inviteId
  // Returns { status: queued|running|done|failed, report: Report|null, error: <error class>|null, model, rubricVersion, updatedAt }.
  // 404 when the invite has no report yet.
  async getReport(inviteId) {
    await delay(300);
    const inv = findById(inviteId);
    if (!inv || !inv.reportRow) throw apiError(404, 'There is no report for this candidate yet.');
    return clone(inv.reportRow);
  },

  // POST /admin/reports/:inviteId/retry
  // (model is null until a report is done; the backend sets it then.)
  // Queues the analysis again: { ok: true, status: 'queued' }. Allowed for a failed report, or one
  // stuck in queued/running for over 20 minutes; 409 otherwise, 404 when there is no report.
  async retryReport(inviteId) {
    await delay(350);
    const inv = findById(inviteId);
    if (!inv || !inv.reportRow) throw apiError(404, 'There is no report for this candidate yet.');
    const row = inv.reportRow;
    if (!canRetryReport(row)) throw apiError(409, 'This report cannot be restarted.');
    const now = new Date().toISOString();
    inv.reportRow = { ...row, status: 'queued', report: null, error: null, model: null, updatedAt: now };
    pushEvent(inv, 'analysis_queued', { retry: true }, now);
    return { ok: true, status: 'queued' };
  },
};


/* ----------------------------------------------------------------------
   5. DEMO ACTIVITY (mock only; delete when the real API is wired)
   Every second refresh of the activity feed, one candidate takes their
   next step, so the live feed visibly updates during a demo.
   ---------------------------------------------------------------------- */

let demoCalls = 0;
const DEMO_STEPS = [
  { id: '7a3c5e19-2d84-4f6b-91e0-c5b8d2a7f403', apply(inv, now) { // omar accepts the terms
    inv.status = 'accepted'; inv.acceptedAt = now; inv.consents.push({ termsVersion: 'v1', acceptedAt: now, pluginVersion: '0.1.0', ip: '203.0.113.24' });
    return { kind: 'terms_accepted', detail: { termsVersion: 'v1', pluginVersion: '0.1.0' } };
  } },
  { id: '1e5f3a9d-8b27-4c61-b0d4-7a2e9c3f5b18', apply(inv, now) { // henrik opens the plugin
    inv.openedAt = now;
    return { kind: 'invite_opened', detail: { pluginVersion: '0.1.0' } };
  } },
  { id: '3b9d7f20-6e14-4a8c-b5d2-91f0c4e6a837', apply(inv, now) { // jun shares a smaller session
    inv.sessions.push({ sessionId: '1c94e6a2', projectCwd: '/Users/[USER]/interview/checkout-form', receivedAt: now, uploadCount: 1, prompts: 15, subagents: 0, findings: 0, pathFlags: 0 });
    return { kind: 'upload_stored', detail: { sessionId: '1c94e6a2', parentSessionId: null, lines: 264, findings: 0, pathFlags: 0, uploadCount: 1 } };
  } },
  { id: '7a3c5e19-2d84-4f6b-91e0-c5b8d2a7f403', apply(inv, now) { // omar shares a session
    inv.sessions.push({ sessionId: 'd8b2f417', projectCwd: '/Users/[USER]/interview/alerting', receivedAt: now, uploadCount: 1, prompts: 19, subagents: 0, findings: 1, pathFlags: 0 });
    return { kind: 'upload_stored', detail: { sessionId: 'd8b2f417', parentSessionId: null, lines: 340, findings: 1, pathFlags: 0, uploadCount: 1 } };
  } },
  { id: '4d6b2e80-9f15-4a3c-b7d8-e1a05c9f2b47', apply(inv, now) { // riley submits
    inv.status = 'completed'; inv.completedAt = now; inv.reportRow = { status: 'queued', report: null, error: null, model: null, rubricVersion: 'v1', updatedAt: now };
    pushEvent(inv, 'submitted', { sessions: inv.sessions.length }, now);
    return { kind: 'analysis_queued', detail: {} };
  } },
];

function addDemoActivity() {
  demoCalls += 1;
  if (demoCalls < 2 || demoCalls % 2 !== 0) return; // not on the first load; then every second refresh
  const step = DEMO_STEPS.shift();
  if (!step) return;
  const inv = findById(step.id);
  if (!inv || inv.status === 'revoked') return;
  const now = new Date().toISOString();
  const event = step.apply(inv, now);
  pushEvent(inv, event.kind, event.detail, now);
}
