import JSZip from 'jszip';
import type { CardRow, SituationRow } from '../../data/types';
import { safeFileName } from './index';
import { toRows } from './rows';
import { toDocx } from './docx';
import { toPdf } from './pdf';
import { toPptx } from './pptx';

const base: CardRow = {
  id: '', deck_id: 'd1', position: 0, type: 'mcq', situation_id: null, source_number: null, stem: null, choices: null,
  correct_index: null, front: null, back: null, rationale: '', answer_status: 'confirmed', rationale_stale: false, updated_at: '',
};
const situations: Record<string, SituationRow> = { s1: { id: 's1', deck_id: 'd1', text: 'Situation 1: Nurse Larry joins Bo. Colling.' } };
const cards: CardRow[] = [
  { ...base, id: 'c3', position: 3, type: 'basic', front: 'Crude birth rate formula', back: 'Live births / population x 1000' },
  { ...base, id: 'c1', position: 1, situation_id: 's1', source_number: 1, stem: 'Community as client means:', choices: ['Alpha', 'Bravo'], correct_index: 0, rationale: 'Because A.' },
  { ...base, id: 'c2', position: 2, situation_id: 's1', source_number: 2, stem: 'Primary focus of CHN:', choices: ['Alpha', 'Bravo'], correct_index: 1, rationale: 'Because B.', answer_status: 'suggested' },
];
const blobText = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

it('rows follow deck order and show each situation once', () => {
  const rows = toRows(cards, situations);
  expect(rows.map((r) => r.number)).toEqual(['1', '2', '3']);
  expect(rows[0].situation).toContain('Nurse Larry');
  expect(rows[1].situation).toBeNull();
  expect(rows[1]).toMatchObject({ answer: 'B. Bravo', choices: ['A. Alpha', 'B. Bravo'], explanation: 'Because B.' });
  expect(rows[2]).toMatchObject({ question: 'Crude birth rate formula', choices: [], answer: 'Live births / population x 1000' });
});

it('makes safe file names', () => {
  expect(safeFileName('NP1: Recall/3?')).toBe('NP1- Recall-3-');
  expect(safeFileName('   ')).toBe('deck');
  expect(safeFileName('x'.repeat(200))).toHaveLength(80);
});

it('Word export contains every question, answer and explanation', async () => {
  const zip = await JSZip.loadAsync(await blobText(await toDocx('NP1', toRows(cards, situations))));
  const xml = await zip.file('word/document.xml')!.async('string');
  expect(xml).toContain('Primary focus of CHN:');
  expect(xml).toContain('Answer: B. Bravo');
  expect(xml).toContain('Explanation: Because B.');
  expect(xml).not.toContain('Unverified');
  expect(xml.indexOf('Community as client')).toBeLessThan(xml.indexOf('Primary focus'));
});

it('PowerPoint export has a title slide plus a question and an answer slide per card', async () => {
  const zip = await JSZip.loadAsync(await blobText(await toPptx('NP1', toRows(cards, situations))));
  const slides = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n));
  expect(slides).toHaveLength(7);
  const all = (await Promise.all(slides.map((s) => zip.file(s)!.async('string')))).join('');
  expect(all).toContain('Explanation');
  expect(all).not.toContain('Unverified');
});

it('PDF export is a PDF with the answers in it', async () => {
  const bytes = await blobText(toPdf('NP1', toRows(cards, situations)));
  const text = new TextDecoder('latin1').decode(bytes);
  expect(text.startsWith('%PDF')).toBe(true);
  expect(text).toContain('Answer: B. Bravo');
});

it('PDF explanations stay readable when Nuro writes characters Helvetica lacks', async () => {
  // Real explanation from a generated deck: U+2011 non-breaking hyphens, plus an arrow and ≥.
  const tricky = [{ ...cards[1], rationale: 'Dressings are non‑sterile; BP ≥ 140 → refer.' }];
  const text = new TextDecoder('latin1').decode(await blobText(toPdf('NP1', toRows(tricky, situations))));
  expect(text).toContain('Explanation: Dressings are non-sterile; BP >= 140 -> refer.');
});
