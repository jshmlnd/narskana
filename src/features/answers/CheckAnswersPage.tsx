import { PageTitle } from '../../components/PageTitle';
import { useEffect, useMemo, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Spinner } from '../../components/Spinner';
import { useMe } from '../../app/useMe';
import { NotOwner } from './NotOwner';
import { AnswerReviewList } from './AnswerReviewList';
import { useDeckCards } from './useDeckCards';
import { useRationaleRewrite } from './useRationaleRewrite';

export function CheckAnswersPage() {
  const { id } = useParams() as { id: string };
  const { deck, cards, situations, reload } = useDeckCards(id);
  const me = useMe();
  const rewrite = useRationaleRewrite(id, { onDone: reload, hasStale: cards.some((c) => c.rationale_stale) });
  const resumed = useRef(false);
  const mcqs = useMemo(() => cards.filter((c) => c.type === 'mcq'), [cards]);

  // Resume where she left off: scroll to the first unverified question once.
  useEffect(() => {
    if (resumed.current || !mcqs.length) return;
    resumed.current = true;
    const first = mcqs.find((c) => c.answer_status === 'suggested');
    if (first) requestAnimationFrame(() => document.getElementById(`card-${first.id}`)?.scrollIntoView?.({ block: 'center' }));
  }, [mcqs]);

  if (deck === undefined) return <Spinner />;
  if (deck === null) return <p className="py-10 text-center text-muted">This deck isn't available.</p>;
  if (me && deck.owner_id !== me.id) return <NotOwner deckId={id} />;

  return (
    <div className="mx-auto max-w-2xl">
      <Link to={`/decks/${id}`} className="inline-flex min-h-tap items-center pr-3 text-sm text-muted">← {deck.title}</Link>
      <PageTitle text="Check answers" className="mt-1" />
      <p className="mb-4 mt-1 text-muted">When your review center goes over the answers, tap ✓ if the AI was right or tap the correct letter.</p>
      <AnswerReviewList cards={mcqs} situations={situations} mode="check" onAnswerChanged={rewrite.markDirty} rewriteStatus={rewrite.status} onRetryRewrite={rewrite.flush} />
    </div>
  );
}
