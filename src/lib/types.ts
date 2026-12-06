// Shapes of the backend admin API (eval-backend docs/ARCHITECTURE.md §7.2, §7.3, §10.5, and docs/ACCOUNTS.md
// for accounts and campaigns).
// The mock (src/lib/mock) returns exactly these, so switching to the real API changes nothing else.

import type { DimensionId } from './rubric';

export type InviteStatus = 'pending' | 'accepted' | 'completed' | 'expired' | 'revoked';
export type ReportStatus = 'queued' | 'running' | 'done' | 'failed';
export type SecretHygiene = 'green' | 'amber' | 'red';
export type Isolation = 'respected' | 'violated';
export type Location = 'prompt' | 'tool_input' | 'tool_result' | 'claude_text' | 'other';
// The recruiter's final answer to a submitted candidate (eval-backend docs/ACCOUNTS.md, "Candidate decisions").
export type Decision = 'accepted' | 'rejected';

// GET /admin/invites: one row per candidate, newest first.
export type InviteRow = {
  id: string;
  code: string;
  candidateEmail: string;
  candidateName: string | null; // the candidate's name (eval-backend docs/ACCOUNTS.md "Round 2"); null until given
  role: string;
  status: InviteStatus;
  createdAt: string;
  expiresAt: string;
  completedAt: string | null;
  revokedAt: string | null;
  openedAt: string | null; // first time the plugin checked the invite
  acceptedAt: string | null; // current terms accepted
  sessions: number;
  lastActivityAt: string | null;
  // overall: the finished report's weighted score, worked out by the data source with the report's own rubric
  // snapshot (rubric) when it has one, like the report page (src/lib/rubric.ts reportOverall).
  report: { status: ReportStatus; secretHygiene?: SecretHygiene; isolation?: Isolation; overall?: number; rubric?: RubricEntry[] } | null;
  campaignId?: string; // missing for invites outside a campaign
  decision: Decision | null; // null until a recruiter decides; final once made
  decidedAt: string | null;
  lastEmailedAt: string | null; // when the invite email last went out (null: never); Resend waits 2 minutes after it
};

export type Consent = { termsVersion: string; acceptedAt: string; pluginVersion: string | null; ip: string | null };

export type SessionSummary = {
  sessionId: string;
  projectCwd: string; // username already redacted, e.g. /Users/[USER]/interview/app
  receivedAt: string;
  uploadCount: number;
  prompts: number;
  subagents: number;
  findings: number;
  pathFlags: number;
};

// GET /admin/invites/:id
export type InviteDetail = Omit<InviteRow, 'sessions' | 'report'> & {
  consents: Consent[];
  sessions: SessionSummary[];
  report: { status: ReportStatus } | null;
};

export type EventKind =
  | 'invite_created'
  | 'invite_opened'
  | 'terms_accepted'
  | 'upload_stored'
  | 'upload_rejected'
  | 'submitted'
  | 'analysis_queued'
  | 'analysis_started'
  | 'analysis_done'
  | 'analysis_failed'
  | 'invite_revoked'
  | 'invite_resent' // the invite email was sent again (POST /admin/invites/:id/resend)
  | 'decision_made';

// GET /admin/invites/:id/events (oldest first). `detail` is metadata only, never content.
// invite_created has { role } from the dashboard, or { via: 'apply' } when the candidate applied through the
// campaign's careers-page link.
export type ActivityEvent = { id: string; at: string; kind: EventKind; detail: Record<string, unknown> };
// GET /admin/events (newest first)
export type FeedEvent = ActivityEvent & { invite: { id: string; candidateEmail: string; candidateName: string | null; role: string } };

export type Stats = {
  prompts: number;
  toolCalls: Record<string, number>;
  firstTs: string | null;
  lastTs: string | null;
  durationMin: number;
};

export type Evaluation = {
  summary: string;
  // 1–5 per dimension, by key: a built-in DimensionId, or a campaign's own dimension (custom_ + 8 hex) that
  // src/lib/rubric.ts doesn't know; the report's `rubric` names those.
  scores: Partial<Record<string, number>>;
  // 2–3 sentences per scored key on what the candidate did; missing on reports written before remarks.
  remarks?: Partial<Record<string, string>>;
  secretHygieneNote: string;
  isolationNote: string;
  // Pointers into the sessions, never prompt text: recruiters see the analysis, not the prompts.
  evidence: { transcript: number; turn: number; dimension: DimensionId | 'secretHygiene' | 'isolation' | (string & {}); why: string }[];
  followUpQuestions: string[];
};

export type Finding = { transcript: number; turn: number; ruleId: string; location: Location; preview: string };
export type PathFlag = { transcript: number; turn: number; tool: string; path: string };

// The dimensions a report was scored on and their weights at the time (eval-backend docs/ACCOUNTS.md "Round 2,
// phase 3"). builtin: the key is a src/lib/rubric.ts id; otherwise it is the campaign's own (custom_ + 8 hex).
export type RubricEntry = { key: string; name: string; weight: number; builtin: boolean };

// The stored report (§10.5).
export type Report = {
  inviteId: string;
  transcripts: { index: number; sessionId: string; projectCwd: string; stats: Stats }[];
  secretHygiene: SecretHygiene;
  isolation: Isolation;
  findings: Finding[];
  pathFlags: PathFlag[];
  evaluation: Evaluation;
  rubric?: RubricEntry[]; // newer reports only; older ones were scored on the built-in rubric
  model: string;
  rubricVersion: string;
  condenseLevel: number;
  generatedAt: string;
};

// GET /admin/reports/:inviteId. `error` is an error class, never a message.
export type ReportRow = {
  status: ReportStatus;
  report: Report | null;
  error: string | null;
  model: string | null;
  rubricVersion: string | null;
  updatedAt: string;
};

// A recruiter account and its settings (GET /admin/me, PATCH /admin/me).
export type User = {
  id: string;
  email: string;
  name: string;
  company: string; // also the hiring company's name in emails to candidates
  website: string | null; // http(s) URL
  replyTo: string | null; // where candidates' replies go; the backend's own address when null
  inviteTtlDays: number; // 1–60: how long new invites stay valid
  roles: string[]; // suggested role names for invites and campaigns (each 1–80 characters, at most 30)
};

// PATCH /admin/me: any of these; the answer is the updated User. null clears website or replyTo.
export type AccountUpdate = Partial<Pick<User, 'name' | 'company' | 'website' | 'replyTo' | 'inviteTtlDays' | 'roles'>>;

// POST /admin/invites, as the page gets it: the new row, and whether the candidate was emailed their code
// (false when the invite has no email address or the hourly email limit was reached).
export type CreatedInvite = InviteRow & { emailed: boolean };

// POST /admin/invites/:id/decision. emailed: false when the invite has no email address or the email failed
// (the decision is saved either way).
export type DecisionResult = { ok: true; decision: Decision; decidedAt: string; emailed: boolean };

// GET /v0/invites/:code/status (public, for the candidate's /status page). Never scores, the report or names.
export type CandidateState = 'not_started' | 'in_review' | 'accepted' | 'not_selected' | 'expired' | 'revoked';
export type CandidateStatus = { role: string | null; company: string | null; state: CandidateState };

// Why a campaign takes no new candidates (eval-backend docs/ACCOUNTS.md "Round 2, phase 2"; the rule:
// src/lib/campaign.ts): closed (its status), expired (past its end date) or full (its candidate limit is reached).
// Apply and POST /admin/invites answer 409 { message, reason } with one of these.
export type ClosedReason = 'closed' | 'expired' | 'full';

// GET /v0/campaigns/:id (public): what a candidate who opens a careers-page link (/start?c=<id>) sees.
// open: false when any reason applies; reason: why (null while open). company is null when the owner's account is gone.
export type PublicCampaign = { role: string; company: string | null; candidateText: string; open: boolean; reason: ClosedReason | null };

// POST /v0/campaigns/:id/apply, from the latest invite for that email in the campaign (eval-backend
// docs/ACCOUNTS.md "Already invited"): alreadyInvited = an open invite exists, its code is re-sent (not within
// the 2-minute wait: retryAfterSeconds is then set); alreadyUsed = the invite ended, nothing is sent.
// Neither: a new invite was created and its code is on its way.
export type ApplyResult = { ok: true; alreadyInvited: boolean; alreadyUsed: boolean; retryAfterSeconds?: number };

// GET /v0/invites/:code (public; through /api/invite with live data), as the downloads page gets it: only
// what it needs: whether to ask the candidate's name first (candidateName is null until given), and the
// campaign's company and message for candidates (both null outside a campaign; candidateText also when empty).
export type PublicInvite = { role: string | null; candidateName: string | null; status: InviteStatus; company: string | null; candidateText: string | null };

// A campaign: one job opening, with its own careers-page link and the rubric dimensions it is scored on.
// The account that created it is its owner; people it is shared with get the role chosen when sharing
// (eval-backend docs/ACCOUNTS.md "Team roles"; what each role may do: src/lib/account.ts).
// The API says open | closed; the web app shows a closed campaign as "Expired".
export type CampaignStatus = 'open' | 'closed';
export type CampaignAccess = 'owner' | 'admin' | 'editor' | 'viewer';
// The roles a campaign can be shared with (POST /admin/campaigns/:id/share); there is one owner, the creator.
export type ShareRole = Exclude<CampaignAccess, 'owner'>;
export type Campaign = {
  id: string;
  name: string; // e.g. "Senior Backend Engineer, Q1"
  role: string; // the job role, e.g. "Backend Engineer"
  candidateText: string; // shown to candidates who open the careers-page link
  // The keys of its dimensions in order (MIN_CAMPAIGN_DIMENSIONS to MAX_CAMPAIGN_DIMENSIONS): built-in ids from
  // src/lib/rubric.ts and the campaign's own (custom_ + 8 hex). Names, text and weights: CampaignDimension.
  dimensions: string[];
  status: CampaignStatus; // closed: no new candidates can start; existing ones keep their reports
  createdAt: string;
  // First submission. The rubric can still change after it: every report keeps the rubric it was scored with.
  lockedAt: string | null;
  link: string; // careers-page link, relative: /start?c=<id>
  // processing: reports queued or running
  counts: { applied: number; processing: number; submitted: number; reportsReady: number; flagged: number };
  access: CampaignAccess; // the signed-in account's part in it
  // End date and candidate limit (eval-backend docs/ACCOUNTS.md "Round 2, phase 2"; rules: src/lib/campaign.ts).
  expiresAt: string | null; // null: no end date
  maxCandidates: number | null; // null: no limit
  expired: boolean; // past expiresAt (worked out by the backend when it answers)
  full: boolean; // its candidates (invites except revoked) reach maxCandidates; false without a limit
};

// POST /admin/campaigns. expiresAt (a future ISO date-time) and maxCandidates (1–100000) are optional; null: none.
export type NewCampaign = Pick<Campaign, 'name' | 'role' | 'candidateText' | 'dimensions'> & Partial<Pick<Campaign, 'expiresAt' | 'maxCandidates'>>;

// PATCH /admin/campaigns/:id (owner or admin): fields left out keep their value, null clears.
export type CampaignLimitsUpdate = Partial<Pick<Campaign, 'expiresAt' | 'maxCandidates'>>;

// One dimension of a campaign's own rubric (eval-backend docs/ACCOUNTS.md "Round 2, phase 3"; rules:
// src/lib/dimensions.ts). Creating a campaign copies the chosen built-ins; owners and admins then change weights,
// remove dimensions and add their own. builtin: the key is a src/lib/rubric.ts id and only `weight` can change.
export type DimensionAnchors = { 1: string; 3: string; 5: string };
export type CampaignDimension = {
  id: string;
  key: string; // a built-in id, or custom_ + 8 hex
  name: string;
  measures: string; // how to measure it
  anchors: DimensionAnchors | null; // what 1, 3 and 5 look like; custom ones may have none
  weight: number; // 0.5–3 in steps of 0.5
  builtin: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
};

// POST /admin/campaigns/:id/dimensions: a custom dimension, added at the end.
export type NewDimension = { name: string; measures: string; anchors: DimensionAnchors | null; weight: number };
// PATCH /admin/campaigns/:id/dimensions/:dimId: fields left out keep their value; anchors: null clears them.
// Built-ins: weight only.
export type DimensionUpdate = Partial<NewDimension>;
// POST /admin/rubric/enhance: the AI helper's rewrite of a draft, already within the rules, so it can be saved as is.
export type EnhancedDimension = { name: string; measures: string; anchors: DimensionAnchors };

// POST /admin/campaigns/:id/ai-filter (eval-backend docs/ACCOUNTS.md "Round 2, phase 4"): invite ids in the campaign,
// best match first, each with a one-line reason; note: a sentence when nothing matched or the request couldn't be
// applied (it can come with candidates too).
export type AiFilterResult = { candidates: { id: string; reason: string }[]; note?: string };
