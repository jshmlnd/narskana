export type TutorCard = {
  id: string;
  position: number;
  type: 'mcq' | 'basic';
  stem: string | null;
  choices: string[] | null;
  correct_index: number | null;
  front: string | null;
  back: string | null;
  rationale: string;
  answer_status: 'suggested' | 'confirmed';
  situation: string | null;
};

const words = (text: string) => new Set(text.toLowerCase().match(/[a-z]{4,}/g) ?? []);

/** Cards sharing the most (4+ letter) words with the question, best first. Keeps the AI's context small. */
export function pickRelated(cards: TutorCard[], question: string, current: string | null, max = 8): TutorCard[] {
  const asked = words(question);
  return cards
    .filter((c) => c.id !== current)
    .map((c) => {
      const text = words([c.stem, ...(c.choices ?? []), c.front, c.back].filter(Boolean).join(' '));
      return { c, score: [...asked].filter((w) => text.has(w)).length };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.c.position - b.c.position)
    .slice(0, max)
    .map((x) => x.c);
}
