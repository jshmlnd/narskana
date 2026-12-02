import { ApiError } from '../../data/api';
import type { Chunk } from '../../lib/chunkText';
import { DailyLimitError, EmptyDocumentError, MAX_CHUNKS, retryChunks, runGeneration, TooManyChunksError, type GenDeps } from './runGeneration';

const c1: Chunk = { text: '1. a', carry: null, fromPage: 1, toPage: 2 };
const c2: Chunk = { text: '2. b', carry: null, fromPage: 3, toPage: 3 };

function makeDeps() {
  return {
    start: vi.fn().mockResolvedValue({ generationId: 'g1', deckId: 'd1' }),
    chunk: vi.fn().mockResolvedValue({ inserted: 1, dropped: 0, skipped: 0 }),
    sleep: vi.fn().mockResolvedValue(undefined),
  } satisfies GenDeps;
}

it('does not start a generation for an empty document', async () => {
  const deps = makeDeps();
  await expect(runGeneration('a.pdf', [], deps)).rejects.toBeInstanceOf(EmptyDocumentError);
  expect(deps.start).not.toHaveBeenCalled();
});

it('processes chunks in order and reports progress', async () => {
  const deps = makeDeps();
  const progress: [number, number][] = [];
  const r = await runGeneration('a.pdf', [c1, c2], deps, (d, t) => progress.push([d, t]));
  expect(deps.chunk.mock.calls.map((c) => c[1])).toEqual([0, 1]);
  expect(r).toEqual({ generationId: 'g1', deckId: 'd1', failed: [], inserted: 2, dropped: 0, skipped: 0 });
  expect(progress).toEqual([[0, 2], [1, 2], [2, 2]]);
});

it('waits and retries on rate limit, then succeeds', async () => {
  const deps = makeDeps();
  deps.chunk.mockRejectedValueOnce(new ApiError(429, 'rate_limited', 3000)).mockResolvedValueOnce({ inserted: 5, dropped: 0 });
  const r = await runGeneration('a.pdf', [c1], deps);
  expect(deps.sleep).toHaveBeenCalledWith(3000);
  expect(r).toMatchObject({ failed: [], inserted: 5 });
});

it('backs off exponentially when no retry hint is given', async () => {
  const deps = makeDeps();
  deps.chunk
    .mockRejectedValueOnce(new ApiError(429, 'rate_limited'))
    .mockRejectedValueOnce(new ApiError(429, 'rate_limited'))
    .mockResolvedValueOnce({ inserted: 1, dropped: 0 });
  await runGeneration('a.pdf', [c1], deps);
  expect(deps.sleep.mock.calls.map((c) => c[0])).toEqual([2000, 4000]);
});

it('reports a chunk as failed after 5 rate-limited attempts and keeps going', async () => {
  const deps = makeDeps();
  deps.chunk.mockImplementation((_g: string, i: number) =>
    i === 0 ? Promise.reject(new ApiError(429, 'rate_limited')) : Promise.resolve({ inserted: 2, dropped: 1 }),
  );
  const r = await runGeneration('a.pdf', [c1, c2], deps);
  expect(deps.chunk.mock.calls.filter((c) => c[1] === 0)).toHaveLength(5);
  expect(r.failed).toEqual([0]);
  expect(r.inserted).toBe(2);
  expect(r.dropped).toBe(1);
});

it('retries bad AI output once', async () => {
  const deps = makeDeps();
  deps.chunk.mockRejectedValue(new ApiError(502, 'bad_ai_output'));
  const r = await runGeneration('a.pdf', [c1], deps);
  expect(deps.chunk).toHaveBeenCalledTimes(2);
  expect(r.failed).toEqual([0]);
});

it('does not retry other errors', async () => {
  const deps = makeDeps();
  deps.chunk.mockRejectedValue(new ApiError(409, 'chunk_cap'));
  const r = await runGeneration('a.pdf', [c1], deps);
  expect(deps.chunk).toHaveBeenCalledTimes(1);
  expect(r.failed).toEqual([0]);
});

it('retryChunks never calls start (no extra daily generation)', async () => {
  const deps = makeDeps();
  const r = await retryChunks('g1', 'd1', [c1, c2], [1], deps);
  expect(deps.start).not.toHaveBeenCalled();
  expect(deps.chunk).toHaveBeenCalledWith('g1', 1, c2);
  expect(r).toMatchObject({ generationId: 'g1', deckId: 'd1', failed: [] });
});

it('maps daily_limit to DailyLimitError', async () => {
  const deps = makeDeps();
  deps.start.mockRejectedValue(new ApiError(429, 'daily_limit'));
  await expect(runGeneration('a.pdf', [c1], deps)).rejects.toBeInstanceOf(DailyLimitError);
});

it('gives up on a chunk instead of waiting longer than a minute', async () => {
  const deps = makeDeps();
  deps.chunk.mockRejectedValue(new ApiError(429, 'rate_limited', 3_600_000)); // Groq daily quota: "come back in an hour"
  const r = await runGeneration('a.pdf', [c1], deps);
  expect(deps.sleep).not.toHaveBeenCalled();
  expect(r.failed).toEqual([0]);
});

it('refuses a document too long for one generation before spending a daily generation', async () => {
  const deps = makeDeps();
  const many = Array.from({ length: MAX_CHUNKS + 1 }, () => c1);
  await expect(runGeneration('a.pdf', many, deps)).rejects.toBeInstanceOf(TooManyChunksError);
  expect(deps.start).not.toHaveBeenCalled();
  expect(MAX_CHUNKS).toBeLessThan(40); // leaves room under the server's 40-call cap for retries
});

it('adds up skipped duplicate questions', async () => {
  const deps = makeDeps();
  deps.chunk.mockResolvedValueOnce({ inserted: 3, dropped: 0, skipped: 2 }).mockResolvedValueOnce({ inserted: 1, dropped: 0, skipped: 1 });
  expect((await runGeneration('a.pdf', [c1, c2], deps)).skipped).toBe(3);
});
