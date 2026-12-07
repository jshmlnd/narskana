import { Icon } from '../../components/Icon';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { RollingNumber } from '../../components/RollingNumber';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../data/api';
import { askTutor, tutorHistory, type TutorMessage } from '../../data/tutor';
import { getRemaining } from '../../data/usage';
import ThoughtLine from '../../components/reactbits/ThoughtLine';
import { Button } from '../../components/Button';

const MAX = 1000;
const LIMIT_TEXT = "You've used your 10 Nuro messages for today. They reset at midnight.";

type Props = {
  deckId: string; deckTitle: string; cardId?: string | null; cardStem?: string | null; onClose(): void;
  /** Sits in the page beside the card (wide screens) instead of covering it; close collapses it. */
  docked?: boolean;
};

export function TutorPanel({ deckId, deckTitle, cardId = null, cardStem = null, onClose, docked = false }: Props) {
  const [messages, setMessages] = useState<Pick<TutorMessage, 'role' | 'content'>[]>([]);
  const [remaining, setRemaining] = useState<number | null | undefined>(undefined);
  const [text, setText] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    tutorHistory(deckId).then(setMessages).catch(() => {});
    getRemaining('tutor').then(setRemaining).catch(() => setRemaining(undefined));
  }, [deckId]);
  // Scroll only the chat list, never the page (matters when docked beside the card).
  useEffect(() => { const list = end.current?.parentElement; if (list) list.scrollTop = list.scrollHeight; }, [messages, waiting]);

  const outOfMessages = remaining === 0;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const q = text.trim();
    if (!q || q.length > MAX || waiting || outOfMessages) return;
    setError(null);
    setWaiting(true);
    setMessages((m) => [...m, { role: 'user', content: q }]);
    try {
      const reply = await askTutor(deckId, q, cardId);
      setMessages((m) => [...m, { role: 'assistant', content: reply }]);
      setText('');
      getRemaining('tutor').then(setRemaining).catch(() => {});
    } catch (err) {
      setMessages((m) => m.slice(0, -1)); // the question wasn't answered; it stays in the box to resend
      const code = err instanceof ApiError ? err.code : '';
      setError(code === 'daily_limit' ? LIMIT_TEXT : code === 'rate_limited' ? 'Nuro is busy. Try again in a minute.' : err instanceof ApiError ? "Nuro couldn't answer just now. Try again in a moment." // the server replied, so it's not the connection
        : "Couldn't reach Nuro. Check your connection.");
      if (code === 'daily_limit') setRemaining(0);
    } finally {
      setWaiting(false);
    }
  }

  return (
    <div
      className={docked
        ? 'sheet sticky top-20 flex h-[calc(100dvh-11rem)] flex-col overflow-hidden'
        : 'fixed inset-0 z-50 flex flex-col bg-bg lg:inset-y-0 lg:left-auto lg:right-0 lg:w-[420px] lg:border-l lg:border-line'}
      {...(docked ? { role: 'complementary', 'aria-label': 'Nuro tutor' } : { role: 'dialog', 'aria-modal': true, 'aria-label': 'Nuro' })}
    >
      <header className="flex items-start gap-3 border-b border-line p-4">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">Nuro · {deckTitle}</h2>
          {typeof remaining === 'number' && <p className="text-xs text-muted"><RollingNumber value={remaining} after=" of 10 messages left today" /></p>}
        </div>
        <Button variant="ghost" className="min-w-tap" onClick={onClose} aria-label={docked ? 'Hide Nuro' : 'Close Nuro'}><Icon icon={Cancel01Icon} size={20} /></Button>
      </header>

      {cardStem && <p className="mx-4 mt-3 truncate font-mark text-xs text-ink"><span className="hl">About: {cardStem.slice(0, 60)}</span></p>}

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {/* Nuro's greeting: always first in the thread, shown locally (not sent to the AI or counted). */}
        <div className="max-w-[85%]">
          <p className="mb-1 font-mark text-xs font-bold text-ink"><span className="hl">Nuro</span></p>
          <p className="sheet rounded-sheet px-3 py-2 text-sm text-ink">
            Hi, I'm Nuro, your PNLE study buddy. {cardStem ? 'Ask me anything about this card' : 'Ask me about any card in this deck'}: why an answer is right,
            what a term means, or a trick to remember it.
          </p>
        </div>
        {messages.map((m, i) => (
          <p key={i} className={`max-w-[85%] whitespace-pre-line rounded-sheet px-3 py-2 text-sm ${m.role === 'user' ? 'ml-auto border border-ink/50 bg-accent-soft text-ink' : 'sheet text-ink'}`}>
            {m.content}
          </p>
        ))}
        {waiting && <ThoughtLine label="Nuro is thinking…" working glyphColor="#ec4899" color="#5f5e5a" />}
        <div ref={end} />
      </div>

      <form onSubmit={send} className="border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {(error || outOfMessages) && <p className="mb-2 text-sm text-amber-900" role="alert">{error ?? LIMIT_TEXT}</p>}
        <div className="flex items-end gap-2">
          <textarea
            className="min-h-tap flex-1 resize-none rounded-sheet border border-line bg-surface px-3 py-2 text-sm focus:border-ink focus:outline-none"
            rows={2}
            maxLength={MAX}
            placeholder="Ask about this deck…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Button disabled={!text.trim() || waiting || outOfMessages}>Send</Button>
        </div>
      </form>
    </div>
  );
}
