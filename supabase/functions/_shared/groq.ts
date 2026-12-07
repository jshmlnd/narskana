export class GroqRateLimitError extends Error {
  constructor(public retryAfterMs: number) {
    super(`Groq rate limited; retry after ${retryAfterMs}ms`);
  }
}

export type GroqOpts = {
  apiKey: string;
  model: string;
  system: string;
  user: string;
  maxTokens: number;
  /** Earlier turns of a conversation, sent between the system and user messages. */
  history?: { role: 'user' | 'assistant'; content: string }[];
};

export async function groqJson(opts: GroqOpts, fetchImpl: typeof fetch = fetch): Promise<unknown> {
  const res = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${opts.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: opts.model,
      temperature: 0.2,
      max_tokens: opts.maxTokens,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: opts.system },
        ...(opts.history ?? []),
        { role: 'user', content: opts.user },
      ],
    }),
  });
  if (res.status === 429) {
    const secs = Number(res.headers.get('retry-after'));
    throw new GroqRateLimitError(Number.isFinite(secs) && secs > 0 ? secs * 1000 : 10_000);
  }
  if (!res.ok) throw new Error(`Groq error ${res.status}: ${(await res.text().catch(() => '')).slice(0, 300)}`);
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return JSON.parse(body.choices?.[0]?.message?.content ?? '');
}
