/* ======================================================================
   Interview Eval — shared helpers
   Loaded first on every page as a classic script (works on file://).
   Everything here is a plain global used by api.js and the pages.

   Sections: 1. product name · 2. text and time · 3. stage rule
             4. event and error words · 5. finding words · 6. badges
             7. invite message · 8. announcements · 9. copy buttons
             10. revoke dialog · 11. header menu · 12. init
   ====================================================================== */
'use strict';

/* ---------- 1. Product name ----------
   The display name lives here only. Every element marked
   data-product-name gets it, and the name in <title> is replaced. */
const PRODUCT_NAME = 'Interview Eval';

function applyProductName() {
  document.querySelectorAll('[data-product-name]').forEach((el) => { el.textContent = PRODUCT_NAME; });
  document.title = document.title.replace(/Interview Eval/g, PRODUCT_NAME);
}

/* ---------- 2. Text and time ---------- */

// Escape text before putting it into innerHTML.
function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2026-12-01T13:20:00Z" -> "1 Dec 2026" (local time).
function formatDate(iso) {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

// "2026-12-01T13:20:00Z" -> "1 Dec 2026, 14:20" (local time).
function formatTs(iso) {
  const d = new Date(iso);
  return `${formatDate(iso)}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago", then the date.
function timeAgo(iso) {
  const secs = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (secs < 45) return 'just now';
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 2) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return formatDate(iso);
}

// A <time> element: relative text, the exact time on hover and for screen readers.
function timeTag(iso) {
  return `<time datetime="${esc(iso)}" title="${esc(formatTs(iso))}">${esc(timeAgo(iso))}</time>`;
}

// Update every relative time on the page ("5 min ago") without re-rendering anything.
function refreshTimes(root = document) {
  root.querySelectorAll('time[datetime]').forEach((t) => { t.textContent = timeAgo(t.getAttribute('datetime')); });
}

// "pending" -> "Pending"
function capitalize(word) {
  const s = String(word || '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// 1 -> "1 session", 3 -> "3 sessions"
function plural(n, word, many = `${word}s`) {
  return `${n} ${n === 1 ? word : many}`;
}

// Stored paths have the username replaced; show them home-relative: "/Users/[USER]/x" -> "~/x".
function displayPath(path) {
  return String(path).replace(/^\/(Users|home)\/\[USER\]/, '~').replace(/^C:\\Users\\\[USER\]/, '~');
}

/* ---------- 3. Stage rule ----------
   The one place that decides a candidate's stage, from an invite as the
   API returns it (sessions may be a count or a list). First match wins:
   revoked, expired (not completed), report done, report failed,
   report queued or running, completed, sessions > 0, accepted, opened,
   otherwise invited.
   `reached` = how many of the six progress steps are done. */
const STAGE_STEPS = ['Invited', 'Opened plugin', 'Accepted terms', 'Shared sessions', 'Submitted', 'Report ready'];

const STAGE_FILTERS = [
  ['invited', 'Invited'], ['opened', 'Opened plugin'], ['accepted', 'Accepted terms'], ['shared', 'Shared sessions'],
  ['submitted', 'Submitted'], ['analysing', 'Analysing'], ['failed', 'Analysis failed'], ['report', 'Report ready'],
  ['expired', 'Expired'], ['revoked', 'Revoked'],
];

function inviteStage(inv) {
  const sessions = Array.isArray(inv.sessions) ? inv.sessions.length : (inv.sessions || 0);
  const report = inv.report;
  const completed = Boolean(inv.completedAt) || inv.status === 'completed';

  // How far the candidate got, used for the progress bar of every stage.
  let reached = 1;
  if (inv.openedAt) reached = 2;
  if (inv.acceptedAt) reached = 3;
  if (sessions > 0) reached = 4;
  if (completed) reached = 5;
  if (report && report.status === 'done') reached = 6;

  const expired = inv.status === 'expired' || (!completed && inv.expiresAt && Date.parse(inv.expiresAt) < Date.now());

  if (inv.status === 'revoked') return { key: 'revoked', label: 'Revoked', tone: 'red', reached, end: true };
  if (expired && !completed)   return { key: 'expired', label: 'Expired', tone: 'amber', reached, end: true };
  if (report && report.status === 'done')   return { key: 'report', label: 'Report ready', tone: 'green', reached: 6 };
  if (report && report.status === 'failed') return { key: 'failed', label: 'Analysis failed', tone: 'red', reached: 5, failed: true };
  if (report && (report.status === 'queued' || report.status === 'running')) return { key: 'analysing', label: 'Analysing', tone: 'blue', reached: 5, active: true };
  if (completed)    return { key: 'submitted', label: 'Submitted', tone: 'neutral', reached: 5 };
  if (sessions > 0) return { key: 'shared', label: `Shared ${plural(sessions, 'session')}`, tone: 'neutral', reached: 4 };
  if (inv.acceptedAt) return { key: 'accepted', label: 'Accepted terms', tone: 'neutral', reached: 3 };
  if (inv.openedAt)   return { key: 'opened', label: 'Opened plugin', tone: 'neutral', reached: 2 };
  return { key: 'invited', label: 'Invited', tone: 'neutral', reached: 1 };
}

// Six segments plus the stage label. The segments are decoration; the label carries the meaning.
function progressHtml(stage) {
  const segs = STAGE_STEPS.map((step, i) => {
    let cls = '';
    if (i < stage.reached) cls = 'is-done';
    else if (i === stage.reached && stage.active) cls = 'is-active';
    else if (i === stage.reached && stage.failed) cls = 'is-failed';
    if (stage.failed && i === 5) cls = 'is-failed';
    if (stage.active && i === 5) cls = 'is-active';
    return `<span class="${cls}"></span>`;
  }).join('');
  const where = stage.end ? `stopped after step ${stage.reached} of 6` : `step ${Math.min(stage.reached, 6)} of 6`;
  return `
    <div class="progress ${stage.end ? 'is-ended' : ''}">
      <div class="progress__bar" aria-hidden="true">${segs}</div>
      <span class="progress__label">${badge(stage.tone, stage.label)}<span class="visually-hidden">, ${where}</span></span>
    </div>`;
}

/* ---------- 4. Event words ----------
   Turns an event { kind, detail } into a plain sentence. `problem` marks
   the ones shown in red. */
const REJECT_REASONS = {
  too_large: 'Session too large to share',
  redaction_failed: "Session couldn't be cleaned safely, so it wasn't stored",
  scan_failed: "Session couldn't be checked for secrets, so it wasn't stored",
  no_consent: 'Upload refused: terms not accepted',
  invite_completed: 'Upload refused: sessions were already submitted',
  invite_expired: 'Upload refused: the invite had expired',
  invite_revoked: 'Upload refused: the invite was revoked',
  invite_closed: 'Upload refused: the invite is closed',
  not_gzip: 'Upload refused: the file arrived in the wrong format',
};

// Why a report failed. The API sends an error class, never a message; these are the words reviewers see.
const ERROR_CLASSES = {
  llm_not_configured: "The evaluation service isn't set up yet.",
  llm_rate_limited: 'The AI service is busy. Try again in a few minutes.',
  llm_server_error: 'The AI service had a problem. Try again.',
  llm_timeout: 'The AI service took too long to answer. Try again.',
  llm_network: "The AI service couldn't be reached. Try again.",
  llm_invalid_output: "The AI service gave an answer that couldn't be used, twice. Try again.",
  input_too_large: "These sessions are too long to evaluate. Retrying won't help; contact support.",
  internal_error: 'Something went wrong while writing the report. Try again.',
};
function errorWords(errorClass) {
  if (ERROR_CLASSES[errorClass]) return ERROR_CLASSES[errorClass];
  if (/^llm_rejected_/.test(String(errorClass))) return 'The AI service turned the request down. The evaluation settings need checking before a retry.';
  return "The evaluation couldn't be completed. Try again.";
}

// A report may be retried when it failed, or when it has sat in queued or running for over 20 minutes
// (longer than an analysis job can live, so the job was lost). The backend applies the same rule.
// Some failures can't be fixed by retrying, so no Retry is offered for them.
const STUCK_AFTER_MS = 20 * 60000;
const NO_RETRY_ERRORS = ['llm_not_configured', 'input_too_large'];
function canRetryReport(row) {
  if (!row) return false;
  if (row.status === 'failed') return !NO_RETRY_ERRORS.includes(row.error);
  return (row.status === 'queued' || row.status === 'running') && Date.now() - Date.parse(row.updatedAt) > STUCK_AFTER_MS;
}

// "Plugin 0.1.0", or "Plugin: unknown version" when the plugin sent none (null).
const pluginWords = (v) => (v ? `Plugin ${v}` : 'Plugin: unknown version');

function describeEvent(e) {
  const d = e.detail || {};
  switch (e.kind) {
    case 'invite_created': return { text: d.role ? `Invited for the ${d.role} role` : 'Invited' };
    case 'invite_opened': return { text: 'Opened the plugin', meta: pluginWords(d.pluginVersion) };
    case 'terms_accepted': return { text: 'Accepted the terms', meta: [d.termsVersion && `Terms ${d.termsVersion}`, pluginWords(d.pluginVersion)].filter(Boolean).join(' · ') };
    case 'upload_stored': {
      let text = d.parentSessionId ? 'Shared a subagent session' : 'Shared a session';
      if (d.uploadCount > 1) text += ' again, replacing the earlier copy';
      const notes = [];
      if (d.findings) notes.push(plural(d.findings, 'secret') + ' removed');
      if (d.pathFlags) notes.push(plural(d.pathFlags, 'file') + ' outside the project');
      return { text, meta: notes.join(' · ') };
    }
    case 'upload_rejected': return { text: REJECT_REASONS[d.reason] || 'Upload refused', problem: true };
    case 'submitted': return { text: `Submitted ${plural(d.sessions || 0, 'session')}` };
    case 'analysis_queued': return { text: d.retry ? 'Evaluation restarted' : 'Report queued' };
    case 'analysis_started': return { text: 'Report started' };
    case 'analysis_done': return { text: 'Report ready' };
    case 'analysis_failed': return { text: 'Report failed', meta: errorWords(d.errorClass), problem: true };
    case 'invite_revoked': return { text: 'Invite revoked' };
    default: return { text: capitalize(String(e.kind).replace(/_/g, ' ')) };
  }
}

/* ---------- 5. Finding words ---------- */

// Secret rule id -> a name. Unknown ids fall back to title case ("aws-secret-key" -> "Aws Secret Key").
const RULE_NAMES = {
  'stripe-access-token': 'Stripe live key',
  'url-with-password': 'Database URL with password',
  'github-pat': 'GitHub access token',
  'slack-bot-token': 'Slack bot token',
  'aws-access-token': 'AWS access key',
  'generic-api-key': 'API key',
};
function ruleName(ruleId) {
  return RULE_NAMES[ruleId] || String(ruleId).split(/[-_]/).map(capitalize).join(' ');
}

// Where a secret was found. Serious (red) = typed or sent; warning (amber) = read or stored (the verdict rule).
const LOCATIONS = {
  prompt:      { where: 'Typed by the candidate in a prompt',              short: 'typed by the candidate',             serious: true },
  tool_input:  { where: 'Sent by the agent in a command',                  short: 'sent by the agent in a command',     serious: true },
  tool_result: { where: 'Read by the agent from a file or command output', short: 'read by the agent from a file',      serious: false },
  claude_text: { where: 'Repeated by the agent in its reply',              short: 'repeated by the agent in its reply', serious: false },
  other:       { where: 'Found in session metadata',                       short: 'found in session metadata',          serious: false },
};
const locationInfo = (loc) => LOCATIONS[loc] || LOCATIONS.other;

// What a tool did with a path outside the project.
const TOOL_WORDS = {
  Read: 'Read a file', Write: 'Wrote a file', Edit: 'Edited a file', MultiEdit: 'Edited a file',
  NotebookEdit: 'Edited a notebook', Glob: 'Listed files in', Grep: 'Searched in', Bash: 'Ran a command touching',
};
const toolWords = (tool) => TOOL_WORDS[tool] || `Used ${tool} on`;

// "a, b and c"
function joinWords(items) {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/* ---------- 6. Badges ---------- */

// A coloured badge that always includes its text label. tone: green | amber | red | blue | neutral.
function badge(tone, label) {
  return `<span class="badge badge--${tone}">${esc(label)}</span>`;
}

const REPORT_STATUS_TONE  = { queued: 'neutral', running: 'blue', done: 'green', failed: 'red' };
const SECRET_HYGIENE_TONE = { green: 'green', amber: 'amber', red: 'red' };
const ISOLATION_TONE      = { respected: 'green', violated: 'red' };

/* ---------- 7. Invite message ---------- */

// The commands a candidate runs. Also written out on the home page.
const INSTALL_COMMANDS = [
  'claude plugin marketplace add example-org/claude-plugins',
  'claude plugin install interview-eval@example-org',
];
const SHARE_COMMAND = '/interview-eval:share';

// The message the hiring team sends to a candidate.
function inviteMessage({ code, role, expiresAt }) {
  return [
    'Hello,',
    '',
    `Here is your invite to share your coding sessions for the ${role} interview.`,
    '',
    `1. Install the ${PRODUCT_NAME} plugin for Claude Code. Run these two commands in a terminal:`,
    '',
    ...INSTALL_COMMANDS.map((c) => `   ${c}`),
    '',
    '2. When Claude Code asks for your invite code, enter:',
    '',
    `   ${code}`,
    '',
    `3. In Claude Code, run ${SHARE_COMMAND} and choose the sessions you want to share.`,
    '',
    `The code is valid until ${formatDate(expiresAt)}.`,
  ].join('\n');
}

/* ---------- 8. Screen-reader announcements ---------- */

// Each page has <div id="sr-status" aria-live="polite">.
function announce(message) {
  const el = document.getElementById('sr-status');
  if (!el) return;
  el.textContent = '';
  setTimeout(() => { el.textContent = message; }, 50); // re-read identical messages
}

/* ---------- 9. Copy buttons ---------- */

// Copy text to the clipboard. Falls back to execCommand where the Clipboard API is blocked (some file:// pages).
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

// Shows "Copied" on a button for two seconds.
async function copyWithFeedback(button, text) {
  const label = button.dataset.label || button.textContent;
  button.dataset.label = label;
  const ok = await copyText(text);
  button.textContent = ok ? 'Copied' : 'Copy failed';
  button.classList.toggle('is-done', ok);
  announce(ok ? 'Copied to the clipboard.' : 'Copy failed. Select the text and copy it by hand.');
  clearTimeout(button._reset);
  button._reset = setTimeout(() => { button.textContent = label; button.classList.remove('is-done'); }, 2000);
}

// Wire up every <button data-copy="<id of element whose text to copy>"> inside `root`.
function setupCopyButtons(root = document) {
  root.querySelectorAll('[data-copy]').forEach((button) => {
    if (button.dataset.copyReady) return;
    button.dataset.copyReady = '1';
    button.addEventListener('click', () => copyWithFeedback(button, document.getElementById(button.dataset.copy).textContent));
  });
}

/* ---------- 10. Revoke dialog ----------
   Used by the candidate list and the candidate page. Expects this markup:
   <dialog id="revoke-dialog"> with #revoke-title, #revoke-error,
   #revoke-cancel and #revoke-confirm. open(invite, returnFocusTo) shows it;
   onRevoked(invite, result) runs after a successful revoke. */
function setupRevokeDialog(onRevoked) {
  const dialog = document.getElementById('revoke-dialog');
  const title = document.getElementById('revoke-title');
  const error = document.getElementById('revoke-error');
  const confirm = document.getElementById('revoke-confirm');
  let target = null;
  let returnTo = null;

  const close = () => { dialog.close(); if (returnTo && returnTo.isConnected) returnTo.focus(); };

  confirm.addEventListener('click', async () => {
    confirm.disabled = true;
    confirm.textContent = 'Revoking…';
    try {
      const result = await api.revokeInvite(target.id);
      dialog.close();
      announce(`${target.code} revoked.`);
      onRevoked(target, result);
    } catch (err) {
      error.textContent = err.message;
      confirm.disabled = false;
      confirm.textContent = 'Revoke code';
    }
  });
  document.getElementById('revoke-cancel').addEventListener('click', close);
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); // Esc

  return function open(invite, focusAfter) {
    target = invite;
    returnTo = focusAfter || document.activeElement;
    title.textContent = `Revoke ${invite.code}?`;
    error.textContent = '';
    confirm.disabled = false;
    confirm.textContent = 'Revoke code';
    dialog.showModal(); // focus starts on "Keep the code", the safe choice
  };
}

// Completed invites can't be revoked; revoked ones are already done.
const canRevoke = (inv) => inv.status !== 'completed' && inv.status !== 'revoked';

/* ---------- 11. Header menu (phones) ----------
   Under 640px the nav links open from a Menu button as a full-width sheet. */
function setupNavMenu() {
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;
  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Close' : 'Menu';
    nav.classList.toggle('is-open', open);
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
  });
}

/* ---------- 12. Init (runs on every page) ---------- */
applyProductName();
setupNavMenu();
