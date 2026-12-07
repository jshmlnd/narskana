import { BackLink } from '../../components/BackLink';
import { RollingNumber } from '../../components/RollingNumber';
import { PageTitle } from '../../components/PageTitle';
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { getDeckView } from '../../data/decks';
import { DeleteDeckButton } from './DeleteDeckButton';
import { toast } from '../../components/Toaster';
import { createCard, deleteCard, listCards, setAnswer, updateCard } from '../../data/cards';
import type { CardCounts, CardRow, DeckRow, OwnerSummary, SituationRow } from '../../data/types';
import { Button, buttonClass } from '../../components/Button';
import { Spinner } from '../../components/Spinner';
import { CardEditor, type CardFields } from './CardEditor';
import { useMediaQuery, WIDE } from '../../app/useMediaQuery';
import { useMe } from '../../app/useMe';
import { VisibilityControl } from './VisibilityControl';
import { ShareButton } from './ShareButton';
import { PublicDeckView } from './PublicDeckView';
import { DeckLike } from './DeckLike';
import { TutorPanel } from '../tutor/TutorPanel';
import { ExportMenu } from './ExportMenu';

type Editing = { card: CardRow | null } | null; // card null = new card

export function DeckPage() {
  const { id } = useParams() as { id: string };
  const justImported = (useLocation().state as { imported?: boolean } | null)?.imported;
  const me = useMe();
  const [deck, setDeck] = useState<DeckRow | null | undefined>(undefined);
  const [view, setView] = useState<{ owner: OwnerSummary; counts: CardCounts } | null>(null);
  const [cards, setCards] = useState<CardRow[]>([]);
  const [situations, setSituations] = useState<Record<string, SituationRow>>({});
  const [editing, setEditing] = useState<Editing>(null);
  const [tutorOpen, setTutorOpen] = useState(false);
  const wide = useMediaQuery(WIDE);

  const load = useCallback(async () => {
    // Cards only after the deck is known visible: a bad id must end on "not available", not a stuck spinner.
    const v = await getDeckView(id).catch(() => null);
    if (!v) { setDeck(null); return; }
    const c = await listCards(id);
    setDeck(v.deck);
    setView(v && { owner: v.owner, counts: v.counts });
    setCards(c.cards);
    setSituations(c.situations);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (deck === undefined || me === undefined) return <Spinner />;
  if (deck === null || !view) return <p className="py-10 text-center text-muted">This deck isn't available.</p>;
  if (deck.owner_id !== me?.id) return <PublicDeckView deck={deck} owner={view.owner} counts={view.counts} cards={cards} situations={situations} />;

  const confirmed = cards.filter((c) => c.answer_status === 'confirmed').length;

  async function save(fields: CardFields) {
    const base = {
      type: fields.type,
      stem: fields.stem ?? null,
      choices: fields.choices ?? null,
      correct_index: fields.correct_index ?? null,
      front: fields.front ?? null,
      back: fields.back ?? null,
      rationale: fields.rationale ?? '',
    };
    const existing = editing?.card;
    if (existing) {
      const answerMoved = existing.type === 'mcq' && fields.type === 'mcq' && base.correct_index !== existing.correct_index;
      const saved = await updateCard(existing.id, { ...base, ...(answerMoved ? {} : { answer_status: existing.answer_status }) });
      if (answerMoved) await setAnswer(saved, base.correct_index!);
    } else {
      await createCard({ ...base, deck_id: id, situation_id: null, source_number: null });
    }
    toast(existing ? 'Card saved.' : 'Card added.');
    setEditing(null);
    load();
  }

  const editor = editing && (
    <CardEditor
      key={editing.card?.id ?? 'new'}
      initial={editing.card ?? undefined}
      onSave={save}
      onCancel={() => setEditing(null)}
    />
  );

  const deleteButton = editing?.card && (
    <Button variant="danger" className="mt-3" onClick={async () => {
      try { await deleteCard(editing.card!.id); toast('Card deleted.'); setEditing(null); load(); } catch { toast("Couldn't delete the card. Try again.", 'error'); }
    }}>Delete card</Button>
  );

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-4">
        <BackLink to="/decks">Library</BackLink>
        <PageTitle text={deck.title} className="mt-1" />
        <p className="text-muted">{cards.length} cards · <RollingNumber value={confirmed} after={`/${cards.length} confirmed`} /></p>
        {justImported && <p className="mt-2 text-sm text-green-800">Imported. This copy is yours to edit.</p>}
        {deck.imported_from && !justImported && <p className="mt-1 text-xs text-muted">Imported copy — changes here don't affect the original.</p>}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <VisibilityControl deck={deck} onChange={setDeck} />
          {deck.visibility === 'public' && <ShareButton deckId={deck.id} title={deck.title} />}
          {deck.visibility === 'public' && <DeckLike deckId={deck.id} isOwner />}
        </div>
        {/* Compact action row: smaller text and padding, still a comfortable 38px tap height. */}
        <div className="mt-4 flex flex-wrap gap-1.5 text-sm [&_a]:min-h-[38px] [&_a]:px-3 [&_button]:min-h-[38px] [&_button]:px-3">
          {!cards.length ? <Button variant="ghost" disabled>Flashcards</Button> : <Link to={`/decks/${id}/flashcards`} className={buttonClass('ghost')}>Flashcards</Link>}
          {!cards.length ? <Button variant="ghost" disabled>Quiz</Button> : <Link to={`/decks/${id}/quiz`} className={buttonClass('ghost')}>Quiz</Link>}
          {!cards.some((c) => c.type === 'mcq') ? <Button variant="ghost" disabled>Check answers</Button> : <Link to={`/decks/${id}/check`} className={buttonClass('ghost')}>Check answers</Link>}
          <Button variant="ghost" onClick={() => setEditing({ card: null })}>Add card</Button>
          <Button variant="ghost" onClick={() => setTutorOpen(true)} disabled={!cards.length}>Ask Nuro</Button>
          <ExportMenu deck={deck} cards={cards} situations={situations} />
        </div>
      </header>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-6">
        <ul className="space-y-2">
          {cards.map((c) => (
            <li key={c.id}>
              <button
                onClick={() => setEditing({ card: c })}
                className={`w-full min-h-tap rounded-sheet border p-3 text-left ${editing?.card?.id === c.id ? 'border-accent' : 'border-line'} bg-surface`}
              >
                <p className="line-clamp-2">
                  {c.source_number != null && <span className="mr-1 text-muted">{c.source_number}.</span>}
                  {c.type === 'mcq' ? c.stem : c.front}
                </p>
                {c.rationale && <p className="mt-1 text-sm text-ink/85"><span className="font-bold text-ink">Explanation:</span> {c.rationale}</p>}
                <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                  {c.situation_id && situations[c.situation_id] && <span className="min-w-0 truncate font-mark">{situations[c.situation_id].text.slice(0, 40)}</span>}
                  {c.answer_status === 'confirmed' && <span className="hl-green font-mark text-ink">confirmed</span>}
                </div>
              </button>
            </li>
          ))}
          {!cards.length && <p className="py-6 text-center text-muted">No cards yet. Add one or upload a reviewer.</p>}
        </ul>

        {/* Tablet landscape / desktop: editor sits beside the list. Smaller screens: full-screen sheet. */}
        {wide && (
          <aside>
            {editor ?? <p className="rounded-sheet border border-dashed border-line p-6 text-center text-muted">Select a card to edit it.</p>}
            {deleteButton}
          </aside>
        )}
      </div>
      {!wide && editing && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-bg p-4">
          {editor}
          {deleteButton}
        </div>
      )}

      {tutorOpen && <TutorPanel deckId={deck.id} deckTitle={deck.title} onClose={() => setTutorOpen(false)} />}

      <DeleteDeckButton deckId={id} title={deck.title} />
    </div>
  );
}
