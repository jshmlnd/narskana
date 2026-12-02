// Validates AI output. Dependency-free: imported by Edge Functions, Vitest and the client.
export type GenSituation = { key: string; text: string };
export type GenMcq = {
  type: 'mcq';
  source_number: number | null;
  situation_key: string | null;
  stem: string;
  choices: string[];
  correct_index: number;
  rationale: string;
};
export type GenBasic = { type: 'basic'; front: string; back: string; rationale: string };
export type GeneratedChunk = { mode: 'mcq_extract' | 'notes'; situations: GenSituation[]; cards: (GenMcq | GenBasic)[] };

export class SchemaError extends Error {}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function parseCard(c: unknown, situationKeys: Set<string>): GenMcq | GenBasic | null {
  if (!isObj(c)) return null;
  if (c.type === 'mcq') {
    const stem = str(c.stem);
    const choices = Array.isArray(c.choices) ? c.choices.map(str) : [];
    const idx = c.correct_index;
    if (!stem || choices.length < 2 || choices.length > 6 || choices.some((x) => !x)) return null;
    if (typeof idx !== 'number' || !Number.isInteger(idx) || idx < 0 || idx >= choices.length) return null;
    const n = c.source_number;
    const key = str(c.situation_key);
    return {
      type: 'mcq',
      source_number: typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : null,
      situation_key: situationKeys.has(key) ? key : null,
      stem,
      choices,
      correct_index: idx,
      rationale: str(c.rationale),
    };
  }
  if (c.type === 'basic') {
    const front = str(c.front);
    const back = str(c.back);
    if (!front || !back) return null;
    return { type: 'basic', front, back, rationale: str(c.rationale) };
  }
  return null;
}

/** Drops invalid cards (counted in `dropped`); throws SchemaError only if the shape is unusable. */
export function parseGeneratedChunk(raw: unknown, opts: { extraSituationKeys?: string[] } = {}): { chunk: GeneratedChunk; dropped: number } {
  if (!isObj(raw) || !Array.isArray(raw.cards)) throw new SchemaError('AI output has no cards array');
  const situations: GenSituation[] = (Array.isArray(raw.situations) ? raw.situations : [])
    .filter(isObj)
    .map((s) => ({ key: str(s.key), text: str(s.text) }))
    .filter((s) => s.key && s.text);
  const keys = new Set([...situations.map((s) => s.key), ...(opts.extraSituationKeys ?? [])]);
  const cards = raw.cards.map((c) => parseCard(c, keys));
  const kept = cards.filter((c): c is GenMcq | GenBasic => c !== null);
  return {
    chunk: { mode: raw.mode === 'notes' ? 'notes' : 'mcq_extract', situations, cards: kept },
    dropped: cards.length - kept.length,
  };
}
