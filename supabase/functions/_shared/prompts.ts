export const GENERATE_SYSTEM = `You turn Filipino nursing review material (for the Philippine Nurse Licensure Examination) into study cards.

First decide the mode:
- "mcq_extract": the text already contains numbered multiple-choice questions. Copy every question's stem and choices VERBATIM (fix only broken line wraps and obvious two-column interleaving). Keep the printed question number as source_number. Never invent, merge, reorder or drop choices. Lettered sub-items such as "1 - herbal medicine" belong in the stem.
- "notes": the text is lecture notes or an outline. Write clear 4-choice questions (and some front/back cards for definitions) that test the key facts. source_number is null.

For every multiple-choice card, choose the answer a PNLE examiner would mark correct and set correct_index (0 = A). Write rationale as ONE sentence of at most 30 words explaining why that answer is right.

Situations: paragraphs starting "Situation" give context to the questions after them. Output each as a situation with a short key ("s1", "s2"…) and its full text, and set situation_key on the questions it covers. If CARRIED SITUATION is given, it applies to the questions at the start of the text until a new Situation appears: set situation_key "carry" on those questions and do not repeat it in "situations".

Ignore exam instructions, headers, answer-sheet directions and page furniture.

Reply with ONLY a JSON object:
{"mode":"mcq_extract"|"notes",
 "situations":[{"key":"s1","text":"..."}],
 "cards":[
  {"type":"mcq","source_number":12,"situation_key":"s1"|null,"stem":"...","choices":["...","..."],"correct_index":0,"rationale":"..."},
  {"type":"basic","front":"...","back":"...","rationale":""}
 ]}`;

export function buildChunkPrompt(c: { text: string; carry: string | null }): string {
  return (c.carry ? `CARRIED SITUATION:\n${c.carry}\n\n` : '') + `TEXT:\n${c.text}`;
}

export const RATIONALE_SYSTEM = `You explain answers to Philippine Nurse Licensure Examination questions. For each question, the correct answer has been verified by the student — treat it as correct even if you would have chosen differently. Write ONE sentence of at most 30 words explaining why it is correct.

Reply with ONLY a JSON object: {"rationales":[{"id":"<question id>","rationale":"..."}]}`;

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function buildRationalePrompt(
  cards: { id: string; stem: string; choices: string[]; correct_index: number; situation: string | null }[],
): string {
  return cards
    .map((c) =>
      [
        `id: ${c.id}`,
        c.situation ? `situation: ${c.situation}` : null,
        `question: ${c.stem}`,
        ...c.choices.map((ch, i) => `${LETTERS[i]}. ${ch}`),
        `correct answer: ${LETTERS[c.correct_index]}`,
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n\n');
}
