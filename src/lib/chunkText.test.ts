import { chunkText } from './chunkText';

const page = 'Situation 1: Nurse Larry reviews CHN.\n1. Q one\nA. a\nB. b\n2. Q two\nA. a\nB. b\n';

it('keeps a short document in one chunk', () => {
  const chunks = chunkText([page], 10_000);
  expect(chunks).toHaveLength(1);
  expect(chunks[0]).toMatchObject({ carry: null, fromPage: 1, toPage: 1 });
});

it('splits at question boundaries and carries the open situation forward', () => {
  const chunks = chunkText([page + '3. Q three\nA. a\nB. b\n'], 60);
  expect(chunks.length).toBeGreaterThan(1);
  expect(chunks.every((c) => c.text.length <= 60)).toBe(true);
  expect(chunks[0].text.startsWith('Situation 1')).toBe(true);
  expect(chunks[1].carry).toContain('Situation 1');
  const all = chunks.map((c) => c.text).join('');
  for (const q of ['1. Q one', '2. Q two', '3. Q three']) expect(all).toContain(q);
});

it('does not carry when a chunk starts with its own situation', () => {
  const two = 'Situation 1: A.\n1. Q\nA. a\n' + 'Situation 2: B.\n2. Q\nA. a\n';
  const chunks = chunkText([two], 20);
  const s2 = chunks.find((c) => c.text.startsWith('Situation 2'))!;
  expect(s2.carry).toBeNull();
});

it('hard-splits a block longer than the limit without losing text', () => {
  const long = '1. ' + 'x'.repeat(130);
  const chunks = chunkText([long], 50);
  expect(chunks.every((c) => c.text.length <= 50)).toBe(true);
  expect(chunks.map((c) => c.text).join('')).toBe(long);
});

it('returns nothing for empty input', () => {
  expect(chunkText(['   ', ''])).toEqual([]);
});

it('honours a page range and reports pages', () => {
  const chunks = chunkText(['1. p1\n', '2. p2\n', '3. p3\n'], 6000, { from: 2, to: 3 });
  expect(chunks).toHaveLength(1);
  expect(chunks[0]).toMatchObject({ fromPage: 2, toPage: 3 });
  expect(chunks[0].text).not.toContain('p1');
});

it('tracks which pages each chunk spans', () => {
  const chunks = chunkText(['1. ' + 'a'.repeat(30) + '\n', '2. ' + 'b'.repeat(30) + '\n'], 40);
  expect(chunks.map((c) => [c.fromPage, c.toPage])).toEqual([[1, 1], [2, 2]]);
});

it('never splits a question from its numbered sub-items', () => {
  const q5 = '5. Which are signs of measles?\n1. Fever\n2. Rash\n3. Koplik spots\nA. 1 and 2\nB. 1, 2 and 3\n';
  const doc = '4. Previous question\nA. a\nB. b\n' + q5 + '6. Next question\nA. a\nB. b\n';
  const chunks = chunkText([doc], q5.length + 5);
  const withSubItems = chunks.find((c) => c.text.includes('1. Fever'))!;
  expect(withSubItems.text).toContain('5. Which are signs of measles?');
  expect(withSubItems.text).toContain('B. 1, 2 and 3');
});

it('still splits after a skipped question number', () => {
  const doc = '1. One\nA. a\n2. Two\nA. a\n4. Four (3 was lost)\nA. a\n5. Five\nA. a\n';
  const chunks = chunkText([doc], 20);
  expect(chunks.some((c) => c.text.startsWith('5. Five'))).toBe(true);
});

it('numbering restarts after a Situation (numbered instructions before question 1)', () => {
  const doc = 'INSTRUCTIONS\n1. Shade one box\n2. Avoid erasures\n3. Use pencil\nSituation 1: Nurse.\n1. Real question one\nA. a\nB. b\n2. Real question two\nA. a\n';
  const chunks = chunkText([doc], 40);
  expect(chunks.some((c) => c.text.startsWith('1. Real question one'))).toBe(true);
});
