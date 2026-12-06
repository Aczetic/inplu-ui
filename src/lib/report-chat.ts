// The report chat under a finished report (eval-backend docs/ACCOUNTS.md "Report chat"): any member of the
// campaign asks questions about one candidate; the backend's AI answers from the report only (never transcripts).
// Each account has its own thread per candidate. 30 questions an hour per account.

export const CHAT_MESSAGE_MAX = 1000;

// Shown while the thread is empty; a click sends it.
export const SUGGESTED_QUESTIONS = ['What should we probe in the interview?', 'How careful were they with verification?', 'Any red flags?'];

// The question as the backend takes it: 1–1000 characters after trimming.
export function checkChatMessage(message: string): string | null {
  const text = message.trim();
  if (!text) return 'Type a question first.';
  if (text.length > CHAT_MESSAGE_MAX) return `Keep the question to ${CHAT_MESSAGE_MAX} characters or fewer.`;
  return null;
}
