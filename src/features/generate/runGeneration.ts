import { ApiError } from '../../data/api';
import type { Chunk } from '../../lib/chunkText';

export type GenDeps = {
  start(filename: string): Promise<{ generationId: string; deckId: string }>;
  chunk(generationId: string, index: number, c: Chunk): Promise<{ inserted: number; dropped: number }>;
  sleep(ms: number): Promise<void>;
};
export type GenResult = { generationId: string; deckId: string; failed: number[]; inserted: number; dropped: number };

export class EmptyDocumentError extends Error {}
export class DailyLimitError extends Error {}

const MAX_RATE_LIMIT_ATTEMPTS = 5;

async function sendChunk(deps: GenDeps, generationId: string, index: number, c: Chunk) {
  let badOutputRetried = false;
  for (let attempt = 0; ; attempt++) {
    try {
      return await deps.chunk(generationId, index, c);
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      if (e.code === 'rate_limited' && attempt + 1 < MAX_RATE_LIMIT_ATTEMPTS) {
        await deps.sleep(e.retryAfterMs ?? 2000 * 2 ** attempt);
        continue;
      }
      if (e.code === 'bad_ai_output' && !badOutputRetried) {
        badOutputRetried = true;
        continue;
      }
      return null;
    }
  }
}

async function processChunks(base: { generationId: string; deckId: string }, chunks: Chunk[], indices: number[], deps: GenDeps, onProgress?: (done: number, total: number) => void): Promise<GenResult> {
  const result: GenResult = { ...base, failed: [], inserted: 0, dropped: 0 };
  onProgress?.(0, indices.length);
  for (const [n, i] of indices.entries()) {
    const r = await sendChunk(deps, base.generationId, i, chunks[i]).catch(() => null);
    if (r) {
      result.inserted += r.inserted;
      result.dropped += r.dropped;
    } else {
      result.failed.push(i);
    }
    onProgress?.(n + 1, indices.length);
  }
  return result;
}

/** One upload = one daily generation; chunks are sent one at a time to stay under Groq's shared limits. */
export async function runGeneration(filename: string, chunks: Chunk[], deps: GenDeps, onProgress?: (done: number, total: number) => void): Promise<GenResult> {
  if (!chunks.length) throw new EmptyDocumentError();
  let base;
  try {
    base = await deps.start(filename);
  } catch (e) {
    if (e instanceof ApiError && e.code === 'daily_limit') throw new DailyLimitError();
    throw e;
  }
  return processChunks(base, chunks, chunks.map((_, i) => i), deps, onProgress);
}

/** Re-sends failed chunks under the same generation, so no extra daily generation is used. */
export function retryChunks(generationId: string, deckId: string, chunks: Chunk[], indices: number[], deps: GenDeps, onProgress?: (done: number, total: number) => void): Promise<GenResult> {
  return processChunks({ generationId, deckId }, chunks, indices, deps, onProgress);
}
