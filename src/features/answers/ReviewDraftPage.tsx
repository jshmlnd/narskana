import { PageTitle } from '../../components/PageTitle';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { finishDraft } from '../../data/decks';
import { Button } from '../../components/Button';
import { Spinner } from '../../components/Spinner';
import { useMe } from '../../app/useMe';
import { NotOwner } from './NotOwner';
import { AnswerReviewList } from './AnswerReviewList';
import { useDeckCards } from './useDeckCards';
import { useRationaleRewrite } from './useRationaleRewrite';
import { DeleteDeckButton } from '../decks/DeleteDeckButton';
import { toast } from '../../components/Toaster';

export function ReviewDraftPage() {
  const { id } = useParams() as { id: string };
  const nav = useNavigate();
  const skipped = (useLocation().state as { skipped?: number } | null)?.skipped ?? 0;
  const { deck, cards, situations, reload } = useDeckCards(id);
  const me = useMe();
  const rewrite = useRationaleRewrite(id, { onDone: reload, hasStale: cards.some((c) => c.rationale_stale) });

  if (deck === undefined) return <Spinner />;
  if (deck === null) return <p className="py-10 text-center text-muted">This deck isn't available.</p>;
  if (me && deck.owner_id !== me.id) return <NotOwner deckId={id} />;

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle text="Review your new deck" />
      <p className="mb-4 mt-1 text-muted">
        {deck.title} · {cards.length} cards. Nuro picked an answer for each question. Tap the tick if it's right or tap the correct
        letter to fix it. Anything you don't check stays marked <span className="hl-yellow">Unverified</span>, and you can confirm it later.
      </p>
      {skipped > 0 && (
        <p className="mb-4 rounded-sheet border border-amber-400 bg-hl-yellow/25 p-3 text-sm text-amber-900">
          {skipped} {skipped === 1 ? 'question was' : 'questions were'} skipped because the question number was already used (for example, numbering that restarts at 1).
          Add them with “Add card” on the deck page if you need them.
        </p>
      )}
      <AnswerReviewList cards={cards} situations={situations} mode="draft" onAnswerChanged={rewrite.markDirty} rewriteStatus={rewrite.status} onRetryRewrite={rewrite.flush} />
      <div className="sticky bottom-24 mt-6">
        <Button className="w-full" onClick={async () => { await finishDraft(id); await rewrite.flush(); toast('Deck ready. Time to study.'); nav(`/decks/${id}`); }}>
          Finish review
        </Button>
      </div>
      <DeleteDeckButton deckId={id} title={deck.title} />
    </div>
  );
}
