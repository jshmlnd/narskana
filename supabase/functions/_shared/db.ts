/// <reference lib="deno.ns" />
// Real dependencies for Edge Functions (Deno only — not imported by tests).
import { createClient } from 'npm:@supabase/supabase-js@2';
import type { CardInsert, ChatTurn, Db, Deps } from './types.ts';
import type { TutorCard } from './related.ts';
import type { Plan } from './limits.ts';
import { groqJson } from './groq.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const service = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

function maybe<T>(r: { data: T; error: unknown }): T {
  if (r.error) throw r.error;
  return r.data;
}
function must<T>(r: { data: T; error: unknown }): NonNullable<T> {
  const d = maybe(r);
  if (d == null) throw new Error('no data');
  return d;
}

const db: Db = {
  async getPlan(userId) {
    const p = must(await service.from('profiles').select('plan').eq('id', userId).single());
    return p.plan as Plan;
  },
  async consumeUsage(userId, kind, day, limit, amount) {
    return must(await service.rpc('consume_usage', { p_user: userId, p_kind: kind, p_day: day, p_limit: limit, p_amount: amount })) as number;
  },
  async refundUsage(userId, kind, day, amount) {
    maybe(await service.rpc('refund_usage', { p_user: userId, p_kind: kind, p_day: day, p_amount: amount }));
  },
  async createDraftDeck(userId, filename, title) {
    const d = must(await service.from('decks').insert({ owner_id: userId, title, source: 'upload', source_filename: filename, draft: true }).select('id').single());
    return d.id;
  },
  async createGeneration(userId, deckId) {
    return must(await service.from('generations').insert({ user_id: userId, deck_id: deckId }).select('id').single()).id;
  },
  async getGeneration(id) {
    return maybe(await service.from('generations').select('user_id, deck_id').eq('id', id).maybeSingle());
  },
  async claimChunkCall(id, userId) {
    return must(await service.rpc('claim_chunk_call', { p_generation: id, p_user: userId })) as boolean;
  },
  async releaseChunkCall(id) {
    maybe(await service.rpc('release_chunk_call', { p_generation: id }));
  },
  async upsertSituations(deckId, texts) {
    const rows = must(await service.rpc('upsert_situations', { p_deck: deckId, p_texts: texts })) as { text: string; id: string }[];
    return Object.fromEntries(rows.map((r) => [r.text, r.id]));
  },
  async insertCards(rows: CardInsert[]) {
    const r = must(await service.from('cards').upsert(rows, { onConflict: 'deck_id,source_number', ignoreDuplicates: true }).select('id'));
    return r.length;
  },
  async deckOwner(deckId) {
    return maybe(await service.from('decks').select('owner_id').eq('id', deckId).maybeSingle())?.owner_id ?? null;
  },
  async staleCards(deckId, limit) {
    const rows = must(
      await service.from('cards').select('id, stem, choices, correct_index, situations(text)')
        .eq('deck_id', deckId).eq('type', 'mcq').eq('rationale_stale', true).order('position').limit(limit),
    ) as unknown as { id: string; stem: string; choices: string[]; correct_index: number; situations: { text: string } | null }[];
    return rows.map((r) => ({ id: r.id, stem: r.stem, choices: r.choices, correct_index: r.correct_index, situation: r.situations?.text ?? null }));
  },
  async countStale(deckId) {
    const r = await service.from('cards').select('id', { count: 'exact', head: true }).eq('deck_id', deckId).eq('type', 'mcq').eq('rationale_stale', true);
    if (r.error) throw r.error;
    return r.count ?? 0;
  },
  async readableDeck(userId, deckId) {
    const d = maybe(await service.from('decks').select('title, owner_id, visibility').eq('id', deckId).maybeSingle());
    return d && (d.visibility === 'public' || d.owner_id === userId) ? { title: d.title } : null;
  },
  async tutorCards(deckId) {
    const rows = must(
      await service.from('cards').select('id, position, type, stem, choices, correct_index, front, back, rationale, answer_status, situations(text)').eq('deck_id', deckId).order('position'),
    ) as unknown as (Omit<TutorCard, 'situation'> & { situations: { text: string } | null })[];
    return rows.map(({ situations, ...c }) => ({ ...c, situation: situations?.text ?? null }));
  },
  async tutorHistory(userId, deckId, limit) {
    const rows = must(
      await service.from('tutor_messages').select('role, content').eq('user_id', userId).eq('deck_id', deckId).order('created_at', { ascending: false }).limit(limit),
    ) as ChatTurn[];
    return rows.reverse();
  },
  async saveTutorMessages(userId, deckId, cardId, user, assistant) {
    const at = Date.now();
    must(await service.from('tutor_messages').insert([
      { user_id: userId, deck_id: deckId, card_id: cardId, role: 'user', content: user, created_at: new Date(at).toISOString() },
      { user_id: userId, deck_id: deckId, card_id: cardId, role: 'assistant', content: assistant, created_at: new Date(at + 1).toISOString() },
    ]).select('id'));
  },
  async saveRationale(cardId, text, explainedIndex) {
    const rows = must(await service.from('cards').update({ rationale: text, rationale_stale: false }).eq('id', cardId).eq('correct_index', explainedIndex).select('id'));
    return rows.length > 0;
  },
};

export function realDeps(): Deps {
  return {
    async userId(req) {
      const token = req.headers.get('Authorization')?.replace(/^Bearer /, '');
      if (!token) return null;
      const { data } = await service.auth.getUser(token);
      return data.user?.id ?? null;
    },
    db,
    groq: (opts) => groqJson(opts),
    model: Deno.env.get('GROQ_MODEL') ?? 'llama-3.3-70b-versatile',
    tutorModel: Deno.env.get('GROQ_TUTOR_MODEL') ?? 'llama-3.1-8b-instant',
    apiKey: Deno.env.get('GROQ_API_KEY') ?? '',
    now: () => new Date(),
  };
}
