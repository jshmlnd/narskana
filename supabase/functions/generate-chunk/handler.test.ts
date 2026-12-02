import { handle } from './handler.ts';
import { fakeDeps } from '../_shared/testing.ts';
import { GroqRateLimitError } from '../_shared/groq.ts';

const post = (body: unknown) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) });
const req = { generationId: 'gen1', chunkIndex: 1, text: 'Situation 1: X\n3. Q?\nA. a\nB. b', carry: null };
const aiChunk = {
  mode: 'mcq_extract',
  situations: [{ key: 's1', text: 'Situation 1: X' }],
  cards: [
    { type: 'mcq', source_number: 3, situation_key: 's1', stem: 'Q?', choices: ['a', 'b'], correct_index: 1, rationale: 'because' },
    { type: 'basic', front: 'F', back: 'B', rationale: '' },
    { type: 'mcq', source_number: 4, situation_key: null, stem: 'bad', choices: ['a'], correct_index: 0, rationale: '' },
  ],
};

it('404 for a generation that is not the caller’s', async () => {
  const deps = fakeDeps();
  deps.db.getGeneration.mockResolvedValue({ user_id: 'someone-else', deck_id: 'deck1' });
  expect((await handle(post(req), deps)).status).toBe(404);
});

it('409 when the chunk cap is reached', async () => {
  const deps = fakeDeps();
  deps.db.claimChunkCall.mockResolvedValue(false);
  const res = await handle(post(req), deps);
  expect(res.status).toBe(409);
  expect(await res.json()).toEqual({ error: 'chunk_cap' });
});

it('413 for oversized text', async () => {
  expect((await handle(post({ ...req, text: 'x'.repeat(16001) }), fakeDeps())).status).toBe(413);
});

it('passes Groq rate limits back with retryAfterMs', async () => {
  const deps = fakeDeps();
  deps.groq.mockRejectedValue(new GroqRateLimitError(5000));
  const res = await handle(post(req), deps);
  expect(res.status).toBe(429);
  expect(await res.json()).toEqual({ error: 'rate_limited', retryAfterMs: 5000 });
  expect(deps.db.releaseChunkCall).toHaveBeenCalledWith('gen1'); // a 429 is not a used call
});

it('502 on unusable AI output', async () => {
  const deps = fakeDeps();
  deps.groq.mockRejectedValue(new SyntaxError('bad json'));
  expect((await handle(post(req), deps)).status).toBe(502);
  deps.groq.mockResolvedValue({ nope: true });
  expect((await handle(post(req), deps)).status).toBe(502);
});

it('saves valid cards as suggested with positions and situations', async () => {
  const deps = fakeDeps();
  deps.groq.mockResolvedValue(aiChunk);
  deps.db.upsertSituations.mockResolvedValue({ 'Situation 1: X': 'sit-uuid' });
  deps.db.insertCards.mockResolvedValue(2);
  const res = await handle(post(req), deps);
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ inserted: 2, dropped: 1, skipped: 0 });
  expect(deps.db.upsertSituations).toHaveBeenCalledWith('deck1', ['Situation 1: X']);
  const rows = deps.db.insertCards.mock.calls[0][0];
  expect(rows[0]).toMatchObject({ deck_id: 'deck1', type: 'mcq', position: 3, source_number: 3, situation_id: 'sit-uuid', answer_status: 'suggested', correct_index: 1 });
  expect(rows[1]).toMatchObject({ type: 'basic', position: 1001, source_number: null, situation_id: null, answer_status: 'suggested' });
});

it('sends the carried situation to the model', async () => {
  const deps = fakeDeps();
  deps.groq.mockResolvedValue({ mode: 'mcq_extract', situations: [], cards: [] });
  await handle(post({ ...req, carry: 'Situation 9: carried' }), deps);
  expect(deps.groq.mock.calls[0][0].user).toContain('Situation 9: carried');
});

it('reports questions skipped because their number was already used', async () => {
  const deps = fakeDeps();
  deps.groq.mockResolvedValue(aiChunk); // 2 valid cards
  deps.db.insertCards.mockResolvedValue(1); // one collided with an existing question number
  const res = await handle(post(req), deps);
  expect(await res.json()).toEqual({ inserted: 1, dropped: 1, skipped: 1 });
});

it('stores the situation text from the document, not the model’s retyped copy', async () => {
  const deps = fakeDeps();
  const text = 'Situation 1: Nurse Larry was hired as Community Health Nurse of Bo-\nColling.\n3. Q?\nA. a\nB. b';
  deps.groq.mockResolvedValue({
    mode: 'mcq_extract',
    situations: [{ key: 's1', text: 'Situation 1: Nurse Larry was hired as Community Health Nurse of BoColling.' }],
    cards: [{ type: 'mcq', source_number: 3, situation_key: 's1', stem: 'Q?', choices: ['a', 'b'], correct_index: 0, rationale: '' }],
  });
  deps.db.upsertSituations.mockImplementation(async (_d: string, texts: string[]) => Object.fromEntries(texts.map((t) => [t, `id:${t}`])));
  await handle(post({ ...req, text }), deps);
  const raw = 'Situation 1: Nurse Larry was hired as Community Health Nurse of Bo-\nColling.';
  expect(deps.db.upsertSituations).toHaveBeenCalledWith('deck1', [raw]);
  expect(deps.db.insertCards.mock.calls[0][0][0].situation_id).toBe(`id:${raw}`);
});

it('links continuing questions to the carried situation via the fixed "carry" key', async () => {
  const deps = fakeDeps();
  const carry = 'Situation 9: Nurse Mike classifies vital data.';
  deps.groq.mockResolvedValue({
    mode: 'mcq_extract',
    situations: [],
    cards: [{ type: 'mcq', source_number: 97, situation_key: 'carry', stem: 'Q?', choices: ['a', 'b'], correct_index: 0, rationale: '' }],
  });
  deps.db.upsertSituations.mockImplementation(async (_d: string, texts: string[]) => Object.fromEntries(texts.map((t) => [t, `id:${t}`])));
  await handle(post({ ...req, text: '97. Q?\nA. a\nB. b', carry }), deps);
  expect(deps.db.upsertSituations).toHaveBeenCalledWith('deck1', [carry]);
  expect(deps.db.insertCards.mock.calls[0][0][0].situation_id).toBe(`id:${carry}`);
});
