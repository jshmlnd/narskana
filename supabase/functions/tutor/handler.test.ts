import { handle } from './handler.ts';
import { fakeDeps } from '../_shared/testing.ts';
import { GroqRateLimitError } from '../_shared/groq.ts';
import { TUTOR_SYSTEM } from '../_shared/prompts.ts';

const post = (body: unknown) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) });
const current = {
  id: 'c1', position: 1, type: 'mcq' as const, stem: 'The primary focus of the CHN is:', choices: ['Cure', 'Promotion'], correct_index: 1,
  front: null, back: null, rationale: 'Prevention first.', answer_status: 'suggested' as const, situation: 'Situation 1: Nurse Larry',
};
const req = { deckId: 'deck1', cardId: 'c1', message: 'Why is B right?' };

function deps() {
  const d = fakeDeps();
  d.db.readableDeck.mockResolvedValue({ title: 'NP1 Recall' });
  d.db.tutorCards.mockResolvedValue([current]);
  d.db.tutorHistory.mockResolvedValue([{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'Hello!' }]);
  d.groq.mockResolvedValue({ reply: 'Because CHN is about promotion.' });
  return d;
}

it('401 when signed out', async () => {
  expect((await handle(post(req), fakeDeps({ userId: null }))).status).toBe(401);
});

it('400 for an empty or too long message', async () => {
  expect((await handle(post({ ...req, message: '  ' }), deps())).status).toBe(400);
  expect((await handle(post({ ...req, message: 'x'.repeat(1001) }), deps())).status).toBe(400);
});

it('404 for a deck the user cannot read, without using quota', async () => {
  const d = deps();
  d.db.readableDeck.mockResolvedValue(null);
  expect((await handle(post(req), d)).status).toBe(404);
  expect(d.db.consumeUsage).not.toHaveBeenCalled();
});

it('404 for a card from another deck, without using quota', async () => {
  const d = deps();
  expect((await handle(post({ ...req, cardId: 'other' }), d)).status).toBe(404);
  expect(d.db.consumeUsage).not.toHaveBeenCalled();
});

it('429 daily_limit when no messages are left, without calling the AI', async () => {
  const d = deps();
  d.db.consumeUsage.mockResolvedValue(0);
  const res = await handle(post(req), d);
  expect(res.status).toBe(429);
  expect(await res.json()).toEqual({ error: 'daily_limit', limit: 10 });
  expect(d.db.consumeUsage).toHaveBeenCalledWith('user1', 'tutor', '2026-12-02', 10, 1);
  expect(d.groq).not.toHaveBeenCalled();
});

it('passes Groq rate limits back and saves nothing', async () => {
  const d = deps();
  d.groq.mockRejectedValue(new GroqRateLimitError(4000));
  const res = await handle(post(req), d);
  expect(res.status).toBe(429);
  expect(await res.json()).toEqual({ error: 'rate_limited', retryAfterMs: 4000 });
  expect(d.db.saveTutorMessages).not.toHaveBeenCalled();
});

it('502 when the AI gives no reply', async () => {
  const d = deps();
  d.groq.mockResolvedValue({});
  expect((await handle(post(req), d)).status).toBe(502);
});

it('answers, saves the exchange, and grounds the AI in the deck', async () => {
  const d = deps();
  const res = await handle(post(req), d);
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ reply: 'Because CHN is about promotion.' });
  expect(d.db.saveTutorMessages).toHaveBeenCalledWith('user1', 'deck1', 'c1', 'Why is B right?', 'Because CHN is about promotion.');
  const opts = d.groq.mock.calls[0][0];
  expect(opts.system).toBe(TUTOR_SYSTEM);
  expect(opts.model).toBe('test-tutor-model');
  expect(opts.user).toContain('NP1 Recall');
  expect(opts.user).toContain('The primary focus of the CHN is:');
  expect(opts.user).toContain('[UNVERIFIED]');
  expect(opts.user).toContain('Why is B right?');
  expect(opts.history).toEqual([{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'Hello!' }]);
  expect(d.db.tutorHistory).toHaveBeenCalledWith('user1', 'deck1', 10);
});

it('the system prompt keeps the tutor on this deck', () => {
  expect(TUTOR_SYSTEM).toMatch(/only/i);
  expect(TUTOR_SYSTEM).toMatch(/this deck/i);
  expect(TUTOR_SYSTEM).toMatch(/UNVERIFIED/);
});

it('a failed AI call gives the message back', async () => {
  for (const failure of [new GroqRateLimitError(1000), new Error('Groq error 401')]) {
    const d = deps();
    d.groq.mockRejectedValue(failure);
    await handle(post(req), d).catch(() => {});
    expect(d.db.refundUsage).toHaveBeenCalledWith('user1', 'tutor', '2026-12-02', 1);
  }
  const d = deps();
  d.groq.mockResolvedValue({});
  await handle(post(req), d);
  expect(d.db.refundUsage).toHaveBeenCalledWith('user1', 'tutor', '2026-12-02', 1);
});

it('a successful answer keeps the message counted', async () => {
  const d = deps();
  await handle(post(req), d);
  expect(d.db.refundUsage).not.toHaveBeenCalled();
});
