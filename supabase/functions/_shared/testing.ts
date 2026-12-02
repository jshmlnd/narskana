// Test helper only (never imported by index.ts).
import { vi } from 'vitest';

export function fakeDeps(opts: { userId?: string | null } = {}) {
  const db = {
    getPlan: vi.fn().mockResolvedValue('free'),
    consumeUsage: vi.fn().mockResolvedValue(1),
    refundUsage: vi.fn().mockResolvedValue(undefined),
    createDraftDeck: vi.fn().mockResolvedValue('deck1'),
    createGeneration: vi.fn().mockResolvedValue('gen1'),
    getGeneration: vi.fn().mockResolvedValue({ user_id: 'user1', deck_id: 'deck1' }),
    claimChunkCall: vi.fn().mockResolvedValue(true),
    releaseChunkCall: vi.fn().mockResolvedValue(undefined),
    upsertSituations: vi.fn().mockResolvedValue({}),
    insertCards: vi.fn().mockResolvedValue(0),
    deckOwner: vi.fn().mockResolvedValue('user1'),
    staleCards: vi.fn().mockResolvedValue([]),
    countStale: vi.fn().mockResolvedValue(0),
    saveRationale: vi.fn().mockResolvedValue(true),
    readableDeck: vi.fn().mockResolvedValue({ title: 'Deck' }),
    tutorCards: vi.fn().mockResolvedValue([]),
    tutorHistory: vi.fn().mockResolvedValue([]),
    saveTutorMessages: vi.fn().mockResolvedValue(undefined),
  };
  return {
    userId: vi.fn().mockResolvedValue(opts.userId === undefined ? 'user1' : opts.userId),
    db,
    groq: vi.fn(),
    model: 'test-model',
    tutorModel: 'test-tutor-model',
    apiKey: 'test-key',
    now: () => new Date('2026-12-02T03:00:00Z'),
  };
}
