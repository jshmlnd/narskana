import type { Plan, UsageKind } from './limits.ts';
import type { GroqOpts } from './groq.ts';
import type { TutorCard } from './related.ts';

export type ChatTurn = { role: 'user' | 'assistant'; content: string };

export type CardInsert = {
  deck_id: string;
  position: number;
  type: 'mcq' | 'basic';
  situation_id: string | null;
  source_number: number | null;
  stem: string | null;
  choices: string[] | null;
  correct_index: number | null;
  front: string | null;
  back: string | null;
  rationale: string;
  answer_status: 'suggested';
};

export type StaleCard = { id: string; stem: string; choices: string[]; correct_index: number; situation: string | null };

export interface Db {
  getPlan(userId: string): Promise<Plan>;
  consumeUsage(userId: string, kind: UsageKind, day: string, limit: number | null, amount: number): Promise<number>;
  refundUsage(userId: string, kind: UsageKind, day: string, amount: number): Promise<void>;
  createDraftDeck(userId: string, filename: string, title: string): Promise<string>;
  createGeneration(userId: string, deckId: string): Promise<string>;
  getGeneration(id: string): Promise<{ user_id: string; deck_id: string } | null>;
  claimChunkCall(id: string, userId: string): Promise<boolean>;
  releaseChunkCall(id: string): Promise<void>;
  /** Returns text -> situation id, reusing existing rows with the same normalized text. */
  upsertSituations(deckId: string, texts: string[]): Promise<Record<string, string>>;
  /** Inserts, skipping duplicate (deck_id, source_number); returns inserted count. */
  insertCards(rows: CardInsert[]): Promise<number>;
  deckOwner(deckId: string): Promise<string | null>;
  staleCards(deckId: string, limit: number): Promise<StaleCard[]>;
  countStale(deckId: string): Promise<number>;
  /** Saves and clears the stale flag only if correct_index still equals the explained answer. */
  saveRationale(cardId: string, text: string, explainedIndex: number): Promise<boolean>;
  /** The deck's title if it's public or owned by userId; null otherwise. */
  readableDeck(userId: string, deckId: string): Promise<{ title: string } | null>;
  tutorCards(deckId: string): Promise<TutorCard[]>;
  /** The last `limit` messages, oldest first. */
  tutorHistory(userId: string, deckId: string, limit: number): Promise<ChatTurn[]>;
  saveTutorMessages(userId: string, deckId: string, cardId: string | null, user: string, assistant: string): Promise<void>;
}

export type Deps = {
  userId(req: Request): Promise<string | null>;
  db: Db;
  groq(opts: GroqOpts): Promise<unknown>;
  model: string;
  tutorModel: string;
  apiKey: string;
  now(): Date;
};
