/// <reference lib="deno.ns" />
// Integration test for the real data layer against the local stack (not run by Vitest).
// Run: npm run test:functions-db   (needs `npx supabase start`)
import { assertEquals } from 'jsr:@std/assert@1';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { realDeps } from './db.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const { db } = realDeps();

Deno.test({ name: 'real db layer: dedupe, situations, conditional rationale save', sanitizeOps: false, sanitizeResources: false }, async () => {
  await admin.from('invite_codes').upsert({ code: 'DBTEST', max_uses: 1000 });
  const email = `dbtest-${crypto.randomUUID()}@narskana.test`;
  const { data: u, error } = await admin.auth.admin.createUser({
    email, password: 'x-' + crypto.randomUUID(), email_confirm: true,
    user_metadata: { invite_code: 'DBTEST', username: 'db_' + crypto.randomUUID().slice(0, 8) },
  });
  if (error) throw error;
  const userId = u.user!.id;
  try {
    const deckId = await db.createDraftDeck(userId, 'x.pdf', 'x');
    const ids = await db.upsertSituations(deckId, ['Situation 1:  Nurse Larry', 'situation 1: nurse larry']);
    assertEquals(new Set(Object.values(ids)).size, 1, 'same situation text dedupes to one row');

    const card = (n: number | null, stem: string) => ({
      deck_id: deckId, position: n ?? 1000, type: 'mcq' as const, situation_id: null, source_number: n, stem,
      choices: ['a', 'b'], correct_index: 0, front: null, back: null, rationale: 'r', answer_status: 'suggested' as const,
    });
    assertEquals(await db.insertCards([card(3, 'Q3'), card(4, 'Q4'), card(null, 'notes A')]), 3);
    assertEquals(await db.insertCards([card(3, 'Q3 again'), card(null, 'notes B')]), 1, 'repeated number skipped, null numbers never collide');

    const { data: q3 } = await admin.from('cards').select('id').eq('deck_id', deckId).eq('source_number', 3).single();
    await admin.from('cards').update({ correct_index: 1, rationale_stale: true }).eq('id', q3!.id);
    assertEquals(await db.saveRationale(q3!.id, 'explains A', 0), false, 'answer changed since: not saved');
    assertEquals(await db.saveRationale(q3!.id, 'explains B', 1), true);
    assertEquals(await db.countStale(deckId), 0);
  } finally {
    await admin.auth.admin.deleteUser(userId);
  }
});

Deno.test({ name: 'real db layer: tutor access and history', sanitizeOps: false, sanitizeResources: false }, async () => {
  await admin.from('invite_codes').upsert({ code: 'DBTEST', max_uses: 1000 });
  const mk = async () => {
    const { data, error } = await admin.auth.admin.createUser({
      email: `dbtest-${crypto.randomUUID()}@narskana.test`, password: 'x-' + crypto.randomUUID(), email_confirm: true,
      user_metadata: { invite_code: 'DBTEST', username: 'db_' + crypto.randomUUID().slice(0, 8) },
    });
    if (error) throw error;
    return data.user!.id;
  };
  const [a, b] = [await mk(), await mk()];
  try {
    const priv = await db.createDraftDeck(a, 'x.pdf', 'Private deck');
    assertEquals(await db.readableDeck(b, priv), null, 'another user cannot reach a private deck');
    assertEquals(await db.readableDeck(a, priv), { title: 'Private deck' });

    await db.saveTutorMessages(a, priv, null, 'Why?', 'Because.');
    await db.saveTutorMessages(a, priv, null, 'And then?', 'Then this.');
    assertEquals(await db.tutorHistory(a, priv, 3), [
      { role: 'assistant', content: 'Because.' },
      { role: 'user', content: 'And then?' },
      { role: 'assistant', content: 'Then this.' },
    ], 'last messages, oldest first');
    assertEquals(await db.tutorHistory(b, priv, 10), [], 'history is per user');
  } finally {
    await admin.auth.admin.deleteUser(a);
    await admin.auth.admin.deleteUser(b);
  }
});
