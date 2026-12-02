import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getDeck, deleteDeck } from '../../data/decks';
import { createCard, deleteCard, listCards, setAnswer, updateCard } from '../../data/cards';
import type { CardRow, DeckRow, SituationRow } from '../../data/types';
import { Button } from '../../components/Button';
import { Spinner } from '../../components/Spinner';
import { UnverifiedBadge } from '../../components/UnverifiedBadge';
import { CardEditor, type CardFields } from './CardEditor';
import { useMediaQuery, WIDE } from '../../app/useMediaQuery';

type Editing = { card: CardRow | null } | null; // card null = new card

export function DeckPage() {
  const { id } = useParams() as { id: string };
  const nav = useNavigate();
  const [deck, setDeck] = useState<DeckRow | null | undefined>(undefined);
  const [cards, setCards] = useState<CardRow[]>([]);
  const [situations, setSituations] = useState<Record<string, SituationRow>>({});
  const [editing, setEditing] = useState<Editing>(null);
  const wide = useMediaQuery(WIDE);

  const load = useCallback(async () => {
    const [d, c] = await Promise.all([getDeck(id), listCards(id)]);
    setDeck(d);
    setCards(c.cards);
    setSituations(c.situations);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (deck === undefined) return <Spinner />;
  if (deck === null) return <p className="py-10 text-center text-muted">This deck isn't available.</p>;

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
    <Button variant="danger" className="mt-3" onClick={async () => { await deleteCard(editing.card!.id); setEditing(null); load(); }}>Delete card</Button>
  );

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-4">
        <Link to="/decks" className="text-sm text-muted">← Library</Link>
        <h1 className="mt-1 text-2xl font-bold">{deck.title}</h1>
        <p className="text-muted">{cards.length} cards · {confirmed}/{cards.length} confirmed</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={`/decks/${id}/flashcards`}><Button disabled={!cards.length}>Flashcards</Button></Link>
          <Link to={`/decks/${id}/quiz`}><Button variant="ghost" disabled={!cards.length}>Quiz</Button></Link>
          <Link to={`/decks/${id}/check`}><Button variant="ghost" disabled={!cards.some((c) => c.type === 'mcq')}>Check answers</Button></Link>
          <Button variant="ghost" onClick={() => setEditing({ card: null })}>Add card</Button>
        </div>
      </header>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-6">
        <ul className="space-y-2">
          {cards.map((c) => (
            <li key={c.id}>
              <button
                onClick={() => setEditing({ card: c })}
                className={`w-full min-h-tap rounded-xl border p-3 text-left ${editing?.card?.id === c.id ? 'border-accent' : 'border-line'} bg-surface`}
              >
                <p className="line-clamp-2">
                  {c.source_number != null && <span className="mr-1 text-muted">{c.source_number}.</span>}
                  {c.type === 'mcq' ? c.stem : c.front}
                </p>
                <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                  {c.situation_id && situations[c.situation_id] && <span>Situation</span>}
                  {c.answer_status === 'suggested' && <UnverifiedBadge />}
                </div>
              </button>
            </li>
          ))}
          {!cards.length && <p className="py-6 text-center text-muted">No cards yet. Add one or upload a reviewer.</p>}
        </ul>

        {/* Tablet landscape / desktop: editor sits beside the list. Smaller screens: full-screen sheet. */}
        {wide && (
          <aside>
            {editor ?? <p className="rounded-2xl border border-dashed border-line p-6 text-center text-muted">Select a card to edit it.</p>}
            {deleteButton}
          </aside>
        )}
      </div>
      {!wide && editing && (
        <div className="fixed inset-0 z-20 overflow-y-auto bg-bg p-4">
          {editor}
          {deleteButton}
        </div>
      )}

      <div className="mt-10 border-t border-line pt-4">
        <Button variant="danger" onClick={async () => { if (confirm(`Delete "${deck.title}" and all its cards? This can't be undone.`)) { await deleteDeck(id); nav('/decks'); } }}>
          Delete deck
        </Button>
      </div>
    </div>
  );
}
