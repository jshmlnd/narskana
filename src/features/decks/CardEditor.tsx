import { Icon } from '../../components/Icon';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { useState } from 'react';
import type { CardType } from '../../data/types';
import { Button } from '../../components/Button';
import { LETTERS } from '../../components/McqView';

export type CardFields = {
  type: CardType;
  stem?: string | null;
  choices?: string[] | null;
  correct_index?: number | null;
  front?: string | null;
  back?: string | null;
  rationale?: string;
};

type Props = { initial?: CardFields; onSave(fields: Required<Pick<CardFields, 'type'>> & CardFields): void; onCancel(): void };

const input = 'w-full rounded-sheet border border-line bg-surface px-3 py-2 min-h-tap focus:border-ink focus:outline-none';

export function CardEditor({ initial, onSave, onCancel }: Props) {
  const [type, setType] = useState<CardType>(initial?.type ?? 'mcq');
  const [stem, setStem] = useState(initial?.stem ?? '');
  const [choices, setChoices] = useState<string[]>(initial?.choices ?? ['', '', '', '']);
  const [correct, setCorrect] = useState(initial?.correct_index ?? 0);
  const [front, setFront] = useState(initial?.front ?? '');
  const [back, setBack] = useState(initial?.back ?? '');
  const [rationale, setRationale] = useState(initial?.rationale ?? '');

  const filled = choices.map((c) => c.trim()).filter(Boolean);
  const mcqError = !stem.trim() ? 'Write the question' : filled.length < 2 ? 'Add at least 2 choices' : choices[correct]?.trim() ? null : 'Pick the correct answer';
  const basicError = !front.trim() || !back.trim() ? 'Fill in both sides' : null;
  const error = type === 'mcq' ? mcqError : basicError;

  function save() {
    if (type === 'mcq') {
      const kept = choices.map((c, i) => ({ c: c.trim(), i })).filter((x) => x.c);
      onSave({ type, stem: stem.trim(), choices: kept.map((x) => x.c), correct_index: kept.findIndex((x) => x.i === correct), rationale: rationale.trim() });
    } else {
      onSave({ type, front: front.trim(), back: back.trim(), rationale: rationale.trim() });
    }
  }

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!error) save(); }}>
      <div className="flex gap-2" role="tablist">
        {(['mcq', 'basic'] as const).map((t) => (
          <Button key={t} type="button" variant={type === t ? 'primary' : 'ghost'} onClick={() => setType(t)} aria-pressed={type === t}>
            {t === 'mcq' ? 'Multiple choice' : 'Front / back'}
          </Button>
        ))}
      </div>

      {type === 'mcq' ? (
        <>
          <label className="block space-y-1">
            <span className="text-sm text-muted">Question</span>
            <textarea className={input} rows={3} value={stem} onChange={(e) => setStem(e.target.value)} />
          </label>
          <fieldset className="space-y-2">
            <legend className="text-sm text-muted">Choices — tap the circle of the correct one</legend>
            {choices.map((c, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="correct"
                  aria-label={`Choice ${LETTERS[i]} is correct`}
                  className="h-6 w-6 accent-accent"
                  checked={correct === i}
                  onChange={() => setCorrect(i)}
                />
                <input className={input} aria-label={`Choice ${LETTERS[i]}`} value={c} onChange={(e) => setChoices(choices.map((x, j) => (j === i ? e.target.value : x)))} />
                {choices.length > 2 && (
                  <Button type="button" variant="ghost" aria-label={`Remove choice ${LETTERS[i]}`} onClick={() => { setChoices(choices.filter((_, j) => j !== i)); setCorrect(correct === i ? 0 : correct > i ? correct - 1 : correct); }}>
                    <Icon icon={Cancel01Icon} size={18} />
                  </Button>
                )}
              </div>
            ))}
            {choices.length < 6 && (
              <Button type="button" variant="ghost" onClick={() => setChoices([...choices, ''])}>Add choice</Button>
            )}
          </fieldset>
        </>
      ) : (
        <>
          <label className="block space-y-1">
            <span className="text-sm text-muted">Front</span>
            <textarea className={input} rows={3} value={front} onChange={(e) => setFront(e.target.value)} />
          </label>
          <label className="block space-y-1">
            <span className="text-sm text-muted">Back</span>
            <textarea className={input} rows={3} value={back} onChange={(e) => setBack(e.target.value)} />
          </label>
        </>
      )}

      <label className="block space-y-1">
        <span className="text-sm text-muted">Explanation (optional)</span>
        <textarea className={input} rows={2} value={rationale} onChange={(e) => setRationale(e.target.value)} />
      </label>

      {error && <p className="text-sm text-amber-900">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={!!error}>Save</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
