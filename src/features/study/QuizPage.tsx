import { BackLink } from '../../components/BackLink';
import { PageTitle } from '../../components/PageTitle';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { listCards } from '../../data/cards';
import { dueCardIds, lastRatings, recordReview } from '../../data/reviews';
import type { CardRow, SituationRow } from '../../data/types';
import { buildQuizSet, QUIZ_SETS, type QuizSetKind } from '../../lib/quizSet';
import { ratingFromQuiz, type Rating } from '../../lib/srs';
import { AnswerNotes, LETTERS, McqView } from '../../components/McqView';
import { SituationBlock } from '../../components/SituationBlock';
import { Button, buttonClass } from '../../components/Button';
import { Spinner } from '../../components/Spinner';
import Counter from '../../components/reactbits/Counter';
import { useReducedMotion } from '../../app/useReducedMotion';
import { OfflineDeckNotice } from '../../components/OfflineDeckNotice';

type Loaded = { cards: CardRow[]; situations: Record<string, SituationRow>; dueIds: Set<string>; lastRatings: Record<string, Rating> };
type Answer = { card: CardRow; correct: boolean; picked: number | null };

export function QuizPage() {
  const { id } = useParams() as { id: string };
  const [params, setParams] = useSearchParams();
  const kind = (QUIZ_SETS.some((s) => s.kind === params.get('set')) ? params.get('set') : 'all') as QuizSetKind;
  const [data, setData] = useState<Loaded | null>(null);
  const [questions, setQuestions] = useState<CardRow[] | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [revealed, setRevealed] = useState(false); // basic cards
  const [done, setDone] = useState(false);
  const [noOfflineCopy, setNoOfflineCopy] = useState(false);
  const still = useReducedMotion();

  useEffect(() => {
    Promise.all([listCards(id), dueCardIds(id), lastRatings(id)])
      .then(([c, dueIds, ratings]) => setData({ cards: c.cards, situations: c.situations, dueIds, lastRatings: ratings }))
      .catch((e) => { if (e?.code === 'offline_no_snapshot') setNoOfflineCopy(true); else throw e; });
  }, [id]);

  useEffect(() => {
    if (data) start(buildQuizSet(data.cards, kind, data));
  }, [data, kind]);

  function start(qs: CardRow[]) {
    setQuestions(qs);
    setIndex(0);
    setAnswers([]);
    setRevealed(false);
    setDone(false);
  }

  if (noOfflineCopy) return <OfflineDeckNotice deckId={id} />;
  if (!data || !questions) return <Spinner />;

  const card = questions[index];
  const current = answers[index];

  function answer(correct: boolean, picked: number | null) {
    setAnswers((a) => [...a, { card, correct, picked }]);
    recordReview(card.id, ratingFromQuiz(correct), 'quiz').catch(() => {});
  }

  const last = index === questions.length - 1;
  const next = () => (last ? setDone(true) : (setIndex(index + 1), setRevealed(false)));

  const picker = (
    <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Which cards">
      {QUIZ_SETS.map((s) => (
        <button
          key={s.kind}
          role="tab"
          aria-selected={s.kind === kind}
          onClick={() => setParams({ set: s.kind })}
          className={`min-h-tap rounded-sheet px-4 text-sm ${s.kind === kind ? 'bg-accent font-bold text-ink border-2 border-ink' : 'bg-raised text-muted'}`}
        >
          {s.label} ({buildQuizSet(data.cards, s.kind, data).length})
        </button>
      ))}
    </div>
  );

  if (done) {
    const score = answers.filter((a) => a.correct).length;
    const missed = answers.filter((a) => !a.correct);
    return (
      <div className="mx-auto max-w-2xl">
        <div className="py-10 text-center">
          <p className="font-mark text-6xl font-bold text-ink" aria-label={`${score} / ${answers.length}`}>
            <span className="hl swipe-in">{still ? score : <Counter value={score} fontSize="1em" fontWeight="inherit" textColor="inherit" />}</span>
            <span className="text-muted"> / {answers.length}</span>
          </p>
          <p className="mt-2 text-muted">{missed.length ? `${missed.length} to review` : 'Perfect score!'}</p>
          <div className="mt-6 flex justify-center gap-2">
            {missed.length > 0 && <Button onClick={() => start(missed.map((m) => m.card))}>Retry missed</Button>}
            <Link to={`/decks/${id}`} className={buttonClass('ghost')}>Back to deck</Link>
          </div>
        </div>
        {missed.length > 0 && (
          <ul className="space-y-2">
            {missed.map(({ card: c }) => (
              <li key={c.id} className="sheet p-3">
                <p>{c.type === 'mcq' ? c.stem : c.front}</p>
                <p className="mt-1 text-sm"><span className="hl-green">
                  {c.type === 'mcq' ? `${LETTERS[c.correct_index!]}. ${c.choices![c.correct_index!]}` : c.back}</span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (!card) {
    return (
      <div className="mx-auto max-w-2xl">
        <BackLink to={`/decks/${id}`}>Deck</BackLink>
        <PageTitle text="Quiz" className="mb-4 mt-1" />
        {picker}
        <p className="py-10 text-center text-muted">No cards in this set.</p>
      </div>
    );
  }

  const situation = card.situation_id ? data.situations[card.situation_id] ?? null : null;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-1 flex items-center justify-between text-sm text-muted">
        <BackLink to={`/decks/${id}`}>Deck</BackLink>
        <span>{index + 1} / {questions.length}</span>
      </div>
      <PageTitle text="Quiz" className="mb-4" />
      {index === 0 && !current && picker}

      <div className="rounded-sheet border border-line bg-surface p-5 sm:p-8">
        {card.type === 'mcq' ? (
          current ? (
            <>
              <p className={`mb-3 font-semibold ${current.correct ? 'text-green-800' : 'text-pen'}`}>{current.correct ? 'Correct' : 'Incorrect'}</p>
              <McqView card={card} situation={situation} showAnswer picked={current.picked} />
            </>
          ) : (
            <>
              {situation && <SituationBlock text={situation.text} />}
              <p className="mb-4 text-lg font-medium leading-snug">{card.stem}</p>
              <div className="space-y-2">
                {card.choices!.map((choice, i) => (
                  <button key={i} onClick={() => answer(i === card.correct_index, i)} className="flex min-h-tap w-full items-start gap-3 rounded-sheet border border-ink/50 bg-surface px-3 py-2 text-left hover:border-accent">
                    <span className="font-semibold text-muted">{LETTERS[i]}.</span>
                    <span>{choice}</span>
                  </button>
                ))}
              </div>
            </>
          )
        ) : (
          <>
            <p className="text-lg font-medium">{card.front}</p>
            {revealed && (
              <>
                <hr className="my-4 border-line" />
                <p className="text-lg">{card.back}</p>
                <AnswerNotes card={card} />
              </>
            )}
            {current && <p className={`mt-3 font-semibold ${current.correct ? 'text-green-800' : 'text-pen'}`}>{current.correct ? 'Correct' : 'Incorrect'}</p>}
          </>
        )}
      </div>

      <div className="mt-4 flex gap-2">
        {card.type === 'basic' && !revealed && <Button className="flex-1" onClick={() => setRevealed(true)}>Reveal</Button>}
        {card.type === 'basic' && revealed && !current && (
          <>
            <Button className="flex-1" variant="ghost" onClick={() => answer(false, null)}>I missed it</Button>
            <Button className="flex-1" onClick={() => answer(true, null)}>I got it</Button>
          </>
        )}
        {current && <Button className="flex-1" onClick={next}>{last ? 'See results' : 'Next'}</Button>}
      </div>
    </div>
  );
}
