'use client';

// "Ask about this candidate": the report chat at the end of a finished report (eval-backend docs/ACCOUNTS.md
// "Report chat"; rules in src/lib/report-chat.ts). Any member of the campaign can use it, and each account sees
// only its own thread. Answers are plain text: line breaks are kept, nothing is rendered as HTML or markdown.
import { useEffect, useRef, useState } from 'react';
import { Loader2, RotateCcw, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api';
import { LIVE_DATA } from '@/lib/live/mode';
import { CHAT_MESSAGE_MAX, checkChatMessage, SUGGESTED_QUESTIONS } from '@/lib/report-chat';
import type { ChatMessage } from '@/lib/types';
import { PRESS, SectionTitle } from './shared';

// The question as shown before the backend answers (its stored copy gets the backend's id).
const localQuestion = (text: string): ChatMessage => ({ id: `local-${Date.now()}`, role: 'user', content: text.trim(), createdAt: new Date().toISOString() });

const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong. Try again.');

export function ReportChat({ inviteId }: { inviteId: string }) {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null); // null while loading
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .listChat(inviteId)
      .then((list) => !cancelled && setMessages(list))
      .catch((err) => {
        if (cancelled) return;
        setMessages([]);
        setProblem(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [inviteId]);

  // Keep the newest message in view as the thread grows (only once there is one, so the page doesn't jump on load).
  useEffect(() => {
    if (messages?.length) endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages?.length, pending]);

  async function send(text: string) {
    if (pending) return;
    const invalid = checkChatMessage(text);
    if (invalid) {
      setProblem(invalid);
      return;
    }
    // Show the question at once; on an error take it back out and put the text back in the box.
    const question = localQuestion(text);
    setMessages((list) => [...(list ?? []), question]);
    setDraft('');
    setProblem(null);
    setPending(true);
    try {
      const reply = await api.askChat(inviteId, text);
      setMessages((list) => [...(list ?? []), reply]);
    } catch (err) {
      setMessages((list) => (list ?? []).filter((m) => m.id !== question.id));
      setDraft(text);
      setProblem(errorText(err));
    } finally {
      setPending(false);
    }
  }

  async function clear() {
    setClearing(true);
    try {
      await api.clearChat(inviteId);
      setMessages([]);
      setProblem(null);
      setConfirmOpen(false);
    } catch (err) {
      setProblem(errorText(err));
      setConfirmOpen(false);
    } finally {
      setClearing(false);
    }
  }

  const empty = messages !== null && messages.length === 0;

  return (
    <section>
      <SectionTitle
        description="Answers come from this report only, never the candidate’s prompts or code. Only you see this chat."
        action={
          messages && messages.length > 0 ? (
            <Button variant="outline" size="sm" className={PRESS} onClick={() => setConfirmOpen(true)} disabled={pending}>
              <RotateCcw aria-hidden />
              New chat
            </Button>
          ) : null
        }
      >
        Ask about this candidate
      </SectionTitle>

      <div className="space-y-3 rounded-xl border bg-card p-3 sm:p-4">
        {!LIVE_DATA && <p className="w-fit rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground">Demo: a fixed reply, not AI</p>}

        {messages === null && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
            Loading the chat
          </p>
        )}

        {messages && messages.length > 0 && (
          <ol className="space-y-3" aria-label="Chat">
            {messages.map((m) => (
              <Message key={m.id} message={m} />
            ))}
            {pending && (
              <li className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
                Writing an answer. This can take up to a minute.
              </li>
            )}
          </ol>
        )}
        <div ref={endRef} />

        {empty && !pending && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Ask anything about this candidate’s sessions, or start with one of these:</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <Button key={q} variant="outline" size="sm" className={`h-auto whitespace-normal py-1.5 text-left ${PRESS}`} onClick={() => send(q)}>
                  {q}
                </Button>
              ))}
            </div>
          </div>
        )}

        {problem && (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        )}

        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            send(draft);
          }}
        >
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // Enter sends; Shift+Enter is a new line (and so is Enter while an input method is composing).
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(draft);
              }
            }}
            placeholder="Ask a question"
            aria-label="Your question"
            maxLength={CHAT_MESSAGE_MAX}
            rows={1}
            className="max-h-40 min-h-10 resize-none"
            disabled={messages === null}
          />
          <Button type="submit" className={PRESS} disabled={pending || messages === null || !draft.trim()}>
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
            Send
          </Button>
        </form>
      </div>

      <Dialog open={confirmOpen} onOpenChange={(open) => !clearing && setConfirmOpen(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Start a new chat?</DialogTitle>
            <DialogDescription>This clears your questions and answers about this candidate. It can’t be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" disabled={clearing}>
                Cancel
              </Button>
            </DialogClose>
            <Button variant="destructive" onClick={clear} disabled={clearing}>
              {clearing && <Loader2 className="animate-spin" aria-hidden />}
              Clear chat
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

// Questions on the right, answers on the left; each is labelled, so the side isn't the only sign of who wrote it.
function Message({ message }: { message: ChatMessage }) {
  const mine = message.role === 'user';
  return (
    <li className={mine ? 'flex justify-end' : 'flex justify-start'}>
      <div className={mine ? 'max-w-[85%] rounded-lg bg-muted px-3 py-2' : 'max-w-[95%] px-1 py-1'}>
        <p className="mb-0.5 text-xs font-medium text-muted-foreground">{mine ? 'You' : 'Answer'}</p>
        <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">{message.content}</p>
      </div>
    </li>
  );
}
