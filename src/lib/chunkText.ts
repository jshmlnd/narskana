export type Chunk = { text: string; carry: string | null; fromPage: number; toPage: number };

type Block = { text: string; from: number; to: number; situation: boolean };

const SITUATION = /^\s*Situation\b/i;
const NUMBERED = /^\s*(\d{1,3})\.\s/;
const MAX_NUMBER_GAP = 5; // tolerate a few question numbers lost in extraction

function toBlocks(pages: string[], firstPage: number): Block[] {
  const blocks: Block[] = [];
  let lastQuestion: number | null = null;
  // A numbered line starts a new question only if it continues the numbering, so
  // "1. Fever / 2. Rash" sub-items inside question 5 stay with question 5.
  const isQuestionStart = (line: string) => {
    const n = Number(NUMBERED.exec(line)?.[1]);
    if (!n) return false;
    if (lastQuestion !== null && (n <= lastQuestion || n > lastQuestion + MAX_NUMBER_GAP)) return false;
    lastQuestion = n;
    return true;
  };
  pages.forEach((page, i) => {
    const pageNo = firstPage + i;
    for (const line of page.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
      const last = blocks[blocks.length - 1];
      const situation = SITUATION.test(line);
      if (situation) lastQuestion = null; // the next numbered line is a question, whatever its number
      if (!last || situation || isQuestionStart(line)) {
        blocks.push({ text: line, from: pageNo, to: pageNo, situation });
      } else {
        last.text += line;
        last.to = pageNo;
      }
    }
  });
  return blocks;
}

/**
 * Packs page text into chunks of at most maxChars, splitting only between questions/situations
 * when possible. `carry` repeats the situation still in effect so the AI can link continuing questions.
 */
export function chunkText(pages: string[], maxChars = 6000, range?: { from: number; to: number }): Chunk[] {
  const from = range?.from ?? 1;
  const to = range?.to ?? pages.length;
  const blocks = toBlocks(pages.slice(from - 1, to), from);

  const chunks: Chunk[] = [];
  let current: Chunk | null = null;
  let openSituation: string | null = null;

  const flush = () => {
    if (current && current.text.trim()) chunks.push(current);
    current = null;
  };
  const start = (b: Block, text: string) => {
    current = { text, carry: b.situation ? null : openSituation, fromPage: b.from, toPage: b.to };
  };

  for (const b of blocks) {
    if (b.text.length > maxChars) {
      flush();
      for (let i = 0; i < b.text.length; i += maxChars) {
        start(b, b.text.slice(i, i + maxChars));
        flush();
      }
    } else if (current && (current as Chunk).text.length + b.text.length <= maxChars) {
      const c = current as Chunk;
      c.text += b.text;
      c.toPage = Math.max(c.toPage, b.to);
    } else {
      flush();
      start(b, b.text);
    }
    if (b.situation) openSituation = b.text.trim();
  }
  flush();
  return chunks;
}
