import { useNavigate, useParams } from 'react-router-dom';
import { finishDraft } from '../../data/decks';
import { Button } from '../../components/Button';
import { Spinner } from '../../components/Spinner';
import { AnswerReviewList } from './AnswerReviewList';
import { useDeckCards } from './useDeckCards';
import { useRationaleRewrite } from './useRationaleRewrite';

export function ReviewDraftPage() {
  const { id } = useParams() as { id: string };
  const nav = useNavigate();
  const { deck, cards, situations, reload } = useDeckCards(id);
  const rewrite = useRationaleRewrite(id, { onDone: reload, hasStale: cards.some((c) => c.rationale_stale) });

  if (deck === undefined) return <Spinner />;
  if (deck === null) return <p className="py-10 text-center text-muted">This deck isn't available.</p>;

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">Review your new deck</h1>
      <p className="mb-4 mt-1 text-muted">
        {deck.title} · {cards.length} cards. The AI picked an answer for each question. Tap ✓ if it's right or tap the correct
        letter to fix it. Anything you don't check stays marked <span className="text-amber-300">Unverified</span>, and you can confirm it later.
      </p>
      <AnswerReviewList cards={cards} situations={situations} mode="draft" onAnswerChanged={rewrite.markDirty} rewriteStatus={rewrite.status} onRetryRewrite={rewrite.flush} />
      <div className="sticky bottom-20 mt-6 lg:bottom-4">
        <Button className="w-full" onClick={async () => { await finishDraft(id); await rewrite.flush(); nav(`/decks/${id}`); }}>
          Finish review
        </Button>
      </div>
    </div>
  );
}
