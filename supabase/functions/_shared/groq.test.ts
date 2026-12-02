import { groqJson, GroqRateLimitError } from './groq.ts';

const opts = { apiKey: 'k', model: 'm', system: 's', user: 'u', maxTokens: 100 };
const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status, headers }));

it('throws GroqRateLimitError with retry-after on 429', async () => {
  const f = reply(429, { error: {} }, { 'retry-after': '3' });
  const err = (await groqJson(opts, f).catch((e) => e)) as GroqRateLimitError;
  expect(err).toBeInstanceOf(GroqRateLimitError);
  expect(err.retryAfterMs).toBe(3000);
});

it('defaults retry to 10s when no header', async () => {
  const err = (await groqJson(opts, reply(429, {})).catch((e) => e)) as GroqRateLimitError;
  expect(err.retryAfterMs).toBe(10000);
});

it('parses the JSON message content and asks for JSON mode', async () => {
  const f = reply(200, { choices: [{ message: { content: '{"cards":[]}' } }] });
  expect(await groqJson(opts, f)).toEqual({ cards: [] });
  const [url, init] = f.mock.calls[0];
  expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
  const body = JSON.parse(init.body);
  expect(body.response_format.type).toBe('json_object');
  expect(body.model).toBe('m');
  expect(init.headers.Authorization).toBe('Bearer k');
});

it('throws on other errors', async () => {
  await expect(groqJson(opts, reply(500, {}))).rejects.toThrow(/500/);
});

it('throws a SyntaxError on non-JSON content', async () => {
  await expect(groqJson(opts, reply(200, { choices: [{ message: { content: 'nonsense' } }] }))).rejects.toBeInstanceOf(SyntaxError);
});
