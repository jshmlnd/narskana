# NarsKaNa Plan 1 — Foundation & Core Study Loop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An invite-only, mobile-first web app where a nursing reviewee uploads her review-center PDF, gets an AI-extracted deck with suggested answers, studies it as Flashcards or Quiz with spaced repetition, and confirms/corrects answers in a fast check-answers pass.

**Architecture:** React + Vite SPA talking directly to Supabase (Auth, Postgres with RLS) for all CRUD. Every Groq call goes through Supabase Edge Functions, which also enforce daily limits. Documents are parsed on the device; only extracted text reaches the server. Edge Function logic lives in dependency-free `handler.ts` files tested with Vitest; `index.ts` only wires real deps.

**Tech Stack:** React 18, TypeScript, Vite, Tailwind CSS 3, React Router 6, @supabase/supabase-js 2, Vitest + @testing-library/react + jsdom, Supabase CLI (local Postgres + pgTAP + Edge Functions/Deno), pdfjs-dist, tesseract.js, mammoth, jszip, ts-fsrs, React Bits (copy-in components, TS + Tailwind variants), pdf-lib (dev, test fixtures).

**Spec:** `docs/superpowers/specs/2026-12-02-narskana-design.md`

**Later plans (not this one):** Plan 2 — profiles, Public/Private + copyright warning, share/import, reports, admin page (invite codes UI, unlist). Plan 3 — AI tutor, DOCX/PDF/PPTX export + import, offline study (IndexedDB + queued reviews), PWA install.

**Prerequisites:** Node 20+, git, Docker Desktop running (for `npx supabase start`), a GroqCloud API key.

## Global Constraints

- Login required on every route except `/login` and `/signup`.
- Sign-up is email + password and requires a valid invite code (checked in Postgres, not the client).
- Theme: dark only. Background `#120f17`, accent `#ec4899`.
- Mobile-first: phone (<768px) single column + bottom tab bar; tablet portrait single column, larger cards; ≥1024px wide (tablet landscape/desktop) two-pane where a list + detail exist. Tap targets ≥ 44px.
- React Bits only for highlight moments (login, session-complete, empty states); never animated backgrounds on study screens; honor `prefers-reduced-motion`.
- Decks default `private`. All tables have RLS enabled.
- Answer status is `suggested` or `confirmed`; anywhere a `suggested` answer is shown it carries a visible "Unverified" badge.
- Free daily limits: 5 deck generations, 10 tutor messages (tutor is Plan 3), 200 rationale rewrites. Paid: generations and tutor unlimited, rewrites 200. Days are Asia/Manila (UTC+8) calendar days. Enforced only inside Edge Functions via `consume_usage`.
- One upload = one generation, however many chunks. Max 40 chunk calls per generation. Chunk text ≤ 6000 chars (client), rejected above 16000 (server).
- Max upload file size 25 MB. Uploaded files are never sent to the server.
- `GROQ_API_KEY` exists only in Edge Function secrets. Model from `GROQ_MODEL` env, default `llama-3.3-70b-versatile`.
- Copy: unverified badge text "Unverified"; stale rationale text "Explanation may not match the answer"; updating text "Updating explanation…".

## Review Focus

1. **Questions split across a chunk boundary or repeated by the AI** → each source question appears exactly once, in source order (unique `(deck_id, source_number)`; test in Task 6).
2. **A situation paragraph in chunk N whose questions continue into chunk N+1** → those questions still link to the same situation (carry + text-hash dedupe; tests in Tasks 5 and 6).
3. **Groq rate limit (429) mid-upload** → the client waits and retries; after retries are exhausted it reports "Pages X–Y failed" and retrying them does not consume another daily generation (tests in Task 7).
4. **Malformed AI output** (choices < 2 or > 6, `correct_index` out of range, unknown situation key, non-JSON) → bad cards are dropped and counted, never saved half-valid (tests in Task 6).
5. **Manila midnight** → usage made at 23:59 Manila and 00:01 Manila land on different days (tests in Task 3).

---

## File Structure

```
package.json, vite.config.ts, vitest.config.ts, tailwind.config.ts, postcss.config.js, index.html, .env.example
src/
  main.tsx, App.tsx, styles.css
  lib/supabase.ts                 – browser Supabase client
  app/AppShell.tsx                – responsive nav (bottom tabs / side nav)
  app/RequireAuth.tsx             – route guard
  app/routes.tsx                  – route table
  data/types.ts                   – row types (DeckRow, CardRow, SituationRow, ReviewStateRow)
  data/api.ts                     – ApiError + callFunction(name, body)
  data/auth.ts, data/decks.ts, data/cards.ts, data/reviews.ts, data/usage.ts
  lib/answers.ts                  – applyAnswer (pure)
  lib/chunkText.ts                – chunking (pure)
  lib/extract/{index,pdf,docx,pptx}.ts
  lib/srs.ts                      – ts-fsrs wrapper (pure)
  lib/quizSet.ts                  – quiz subset selection (pure)
  features/auth/{LoginPage,SignupPage}.tsx
  features/decks/{LibraryPage,DeckPage,CardEditor,NewDeckDialog}.tsx
  features/generate/{UploadPage.tsx,runGeneration.ts}
  features/answers/{AnswerReviewList.tsx,ReviewDraftPage.tsx,CheckAnswersPage.tsx,useRationaleRewrite.ts}
  features/study/{HomePage,FlashcardsPage,QuizPage,SessionComplete}.tsx
  components/{UnverifiedBadge,SituationBlock,McqView,Button}.tsx
  components/reactbits/…          – copied React Bits components
supabase/
  config.toml
  migrations/20261202000001_core.sql
  migrations/20261202000002_study.sql
  tests/database/{rls,invite,usage,generation}.test.sql
  functions/_shared/{schema,limits,groq,prompts,db,http}.ts
  functions/start-generation/{handler,index}.ts
  functions/generate-chunk/{handler,index}.ts
  functions/rewrite-rationales/{handler,index}.ts
tests/fixtures/                   – fixtures built in code (no copyrighted PDFs committed)
```

`supabase/functions/_shared/*.ts` and every `handler.ts` must not import Deno- or `npm:`-specifiers, so Vitest (and the client, for `limits.ts` and `schema.ts`) can import them. Only `db.ts` and `index.ts` may use `npm:@supabase/supabase-js@2` and `Deno`.

---

### Task 1: Scaffold, theme, routing shell, auth guard

**Files:**
- Create: `package.json`, `vite.config.ts`, `vitest.config.ts`, `tailwind.config.ts`, `postcss.config.js`, `index.html`, `.env.example`, `.gitignore`, `src/main.tsx`, `src/App.tsx`, `src/styles.css`, `src/lib/supabase.ts`, `src/app/{AppShell,RequireAuth,routes}.tsx`, `src/components/Button.tsx`
- Test: `src/app/RequireAuth.test.tsx`

**Interfaces:**
- Produces: `supabase` (browser client, from `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`); `<RequireAuth>` (renders children when a session exists, else `<Navigate to="/login" replace state={{from}}/>`, renders nothing while loading); `<AppShell>` with nav items Home `/`, Library `/decks`, Upload `/upload`; Tailwind colors `bg` = `#120f17`, `accent` = `#ec4899`, plus `surface`, `muted` shades of your choice.
- `vitest.config.ts`: environment `jsdom`, include `src/**/*.test.{ts,tsx}` and `supabase/functions/**/*.test.ts`.

- [ ] **Step 1:** `git init`; scaffold with `npm create vite@latest . -- --template react-ts`; install `react-router-dom @supabase/supabase-js`, dev `tailwindcss@3 postcss autoprefixer vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event`. Add scripts `"test": "vitest run"`, `"dev": "vite"`.
- [ ] **Step 2: Write the failing test** `RequireAuth.test.tsx`:

```tsx
it('redirects to /login when there is no session', async () => {
  mockSession(null);
  render(<MemoryRouter initialEntries={['/decks']}><Routes>
    <Route path="/login" element={<p>login page</p>} />
    <Route path="/decks" element={<RequireAuth><p>secret</p></RequireAuth>} />
  </Routes></MemoryRouter>);
  expect(await screen.findByText('login page')).toBeInTheDocument();
  expect(screen.queryByText('secret')).toBeNull();
});
it('renders children when signed in', async () => {
  mockSession({ user: { id: 'u1' } });
  /* same tree */ expect(await screen.findByText('secret')).toBeInTheDocument();
});
```
(`mockSession` = `vi.mock('../lib/supabase')` stubbing `auth.getSession` and `auth.onAuthStateChange`.)

- [ ] **Step 3:** Run `npm test -- src/app/RequireAuth.test.tsx` → FAIL (module not found).
- [ ] **Step 4:** Implement `RequireAuth`, `AppShell` (bottom tab bar below `lg`, left side nav at `lg`+; `min-h-[44px]` nav items; `body` background `#120f17`), `routes.tsx` (placeholder pages), Tailwind config.
- [ ] **Step 5:** Run `npm test` → PASS. Run `npm run dev` and check at 390×844 and 1180×820 that the nav switches between bottom tabs and side nav.
- [ ] **Step 6:** Commit `feat: scaffold app shell, theme and auth guard`.

---

### Task 2: Core database schema, RLS, invite-only sign-up

**Files:**
- Create: `supabase/config.toml` (via `npx supabase init`), `supabase/migrations/20261202000001_core.sql`
- Test: `supabase/tests/database/rls.test.sql`, `supabase/tests/database/invite.test.sql`

**Interfaces (tables, all `id uuid default gen_random_uuid()` unless noted):**
- `profiles(id uuid pk → auth.users on delete cascade, username text unique not null, display_name text, avatar_url text, bio text, plan text not null default 'free' check (plan in ('free','paid')), role text not null default 'user' check (role in ('user','admin')), created_at)`
- `invite_codes(code text pk, max_uses int not null default 1, uses int not null default 0, disabled bool not null default false, created_at)` — RLS on, no policies (service/SQL only).
- `decks(id, owner_id uuid → profiles, title text not null, description text, subject text, visibility text not null default 'private' check in ('public','private'), source text not null check in ('upload','manual','import'), source_filename text, draft bool not null default false, created_at, updated_at)`
- `situations(id, deck_id → decks on delete cascade, text text not null, text_hash text generated always as (md5(lower(regexp_replace(text, '\s+', ' ', 'g')))) stored, unique(deck_id, text_hash))`
- `cards(id, deck_id → decks on delete cascade, position int not null, type text check in ('mcq','basic'), situation_id → situations on delete set null, source_number int, stem text, choices text[], correct_index int, front text, back text, rationale text not null default '', answer_status text not null check in ('suggested','confirmed'), rationale_stale bool not null default false, updated_at)`; check: mcq ⇒ `stem` not null, `array_length(choices,1) between 2 and 6`, `correct_index between 0 and array_length(choices,1)-1`; basic ⇒ `front`, `back` not null. Partial unique index `(deck_id, source_number) where source_number is not null`.
- RLS: `profiles` select for any authenticated user, update own row (not `plan`/`role`: grant column-level update on `username, display_name, avatar_url, bio` only). `decks`: select if `owner_id = auth.uid() or visibility = 'public'`; insert/update/delete only owner. `situations`, `cards`: same via parent deck.
- Trigger `on auth.users after insert` → `handle_new_user()` (security definer): reads `raw_user_meta_data->>'invite_code'` and `->>'username'`; locks the code row; raises `'invalid_invite'` if missing, disabled, or `uses >= max_uses`; increments `uses`; inserts `profiles(id, username)`.

- [ ] **Step 1: Write failing pgTAP tests.** `invite.test.sql`: inserting into `auth.users` with a valid code creates a profile and bumps `uses` to 1; reusing a `max_uses=1` code `throws_ok(…, 'invalid_invite')`; disabled code throws; missing code throws. `rls.test.sql`: as user B (`set local role authenticated; set local request.jwt.claims = '{"sub":"<B>"}'`), `select count(*) from cards where deck_id = <A's private deck>` = 0; A's public deck cards visible to B; B's `update decks … where id = <A's deck>` affects 0 rows; B cannot `update profiles set plan='paid'` (throws permission denied).
- [ ] **Step 2:** `npx supabase start` then `npx supabase test db` → FAIL (tables missing).
- [ ] **Step 3:** Write the migration.
- [ ] **Step 4:** Add `supabase/seed.sql` inserting invite code `LOCALDEV` (`max_uses 50`) for local use. Until Plan 2's admin page exists, production codes are created with an `insert into invite_codes` in the Supabase SQL editor; note this in `README.md`.
- [ ] **Step 5:** `npx supabase db reset && npx supabase test db` → PASS.
- [ ] **Step 6:** Commit `feat: core schema, RLS and invite-only signup`.

---

### Task 3: Usage limits (SQL + shared limits module)

**Files:**
- Modify: `supabase/migrations/20261202000001_core.sql` (append)
- Create: `supabase/functions/_shared/limits.ts`, `src/data/usage.ts`
- Test: `supabase/functions/_shared/limits.test.ts`, `supabase/tests/database/usage.test.sql`

**Interfaces:**
- SQL: `usage_daily(user_id → profiles, day date, generations int default 0, tutor_messages int default 0, rationale_rewrites int default 0, primary key(user_id, day))`, RLS select own row only, no write policies.
- SQL: `consume_usage(p_user uuid, p_kind text, p_day date, p_limit int, p_amount int default 1) returns int`. This is security definer, `revoke execute from public, authenticated` and grant to `service_role` only. It returns the amount actually granted, `0..p_amount`, and `p_limit null` means unlimited. Atomic: upsert the row, then a single `update … set col = col + least(p_amount, greatest(p_limit - col, 0))`. `p_kind` is one of `generation|tutor|rationale` → column.
- TS `limits.ts`: `type UsageKind = 'generation' | 'tutor' | 'rationale'`; `type Plan = 'free' | 'paid'`; `const LIMITS: Record<Plan, Record<UsageKind, number | null>> = { free: { generation: 5, tutor: 10, rationale: 200 }, paid: { generation: null, tutor: null, rationale: 200 } }`; `manilaDay(now: Date): string` (`YYYY-MM-DD`, UTC+8, no DST).
- Client `usage.ts`: `getRemaining(kind: UsageKind): Promise<number | null>` (reads own profile plan + today's `usage_daily` row; `null` = unlimited).

- [ ] **Step 1: Write failing tests.**

```ts
expect(manilaDay(new Date('2026-12-02T15:59:00Z'))).toBe('2026-12-02'); // 23:59 Manila
expect(manilaDay(new Date('2026-12-02T16:01:00Z'))).toBe('2026-12-03'); // 00:01 Manila
expect(LIMITS.free.generation).toBe(5);
expect(LIMITS.free.tutor).toBe(10);
expect(LIMITS.paid.generation).toBeNull();
```
pgTAP: five `consume_usage(u,'generation',d,5)` calls each return 1, the sixth returns 0; `consume_usage(u,'rationale',d,200,150)` = 150 then `(…,100)` = 50; a different `p_day` starts again at full; `authenticated` role calling it throws permission denied.
- [ ] **Step 2:** Run `npm test -- limits` and `npx supabase test db` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Both commands → PASS.
- [ ] **Step 5:** Commit `feat: daily usage limits`.

---

### Task 4: Manual decks and cards

**Files:**
- Create: `src/data/types.ts`, `src/data/decks.ts`, `src/data/cards.ts`, `src/lib/answers.ts`, `src/components/{UnverifiedBadge,SituationBlock,McqView}.tsx`, `src/features/decks/{LibraryPage,DeckPage,CardEditor,NewDeckDialog}.tsx`
- Test: `src/lib/answers.test.ts`, `src/features/decks/CardEditor.test.tsx`, `src/components/McqView.test.tsx`

**Interfaces:**
- `types.ts`: `DeckRow`, `SituationRow`, `CardRow` mirroring Task 2 columns (snake_case keys as returned by supabase-js). `CardDraft = Omit<CardRow, 'id' | 'updated_at'>`.
- `decks.ts`: `listMyDecks(): Promise<(DeckRow & { card_count: number; confirmed_count: number })[]>`, `getDeck(id)`, `createDeck({ title, subject? }): Promise<DeckRow>` (source `'manual'`), `updateDeck(id, patch)`, `deleteDeck(id)`, `finishDraft(id)` (sets `draft=false`).
- `cards.ts`: `listCards(deckId): Promise<{ cards: CardRow[]; situations: Record<string, SituationRow> }>` ordered by `position`; `createCard(draft: CardDraft)` (manual cards: `answer_status 'confirmed'`, position = max+1); `updateCard(id, patch)`; `deleteCard(id)`; `setAnswer(card: CardRow, newIndex: number): Promise<CardRow>` (applies `applyAnswer`; when `answerChanged`, deletes the caller's `review_states` row for that card, a table from Task 8, so wire that delete in Task 8); `confirmAnswer(card)` = `setAnswer(card, card.correct_index!)`.
- `answers.ts`: `applyAnswer(card: Pick<CardRow,'correct_index'|'rationale_stale'>, newIndex: number): { patch: { correct_index: number; answer_status: 'confirmed'; rationale_stale: boolean }; answerChanged: boolean }`.
- `<McqView card situation showAnswer>`: situation via `<SituationBlock>` (collapsed, tap to expand), stem, lettered choices A–F; when `showAnswer`, it highlights the correct choice, shows the rationale and `<UnverifiedBadge>` if `suggested`, and shows "Explanation may not match the answer" if `rationale_stale`.
- Routes: `/decks` → LibraryPage (deck tiles; draft decks show "Draft — review" and link to `/decks/:id/review`; empty state with a React Bits component), `/decks/:id` → DeckPage (title, "X/Y confirmed", buttons Flashcards / Quiz / Check answers / Add card; card list; at ≥1024px card list left + `CardEditor` right, below that the editor opens full-screen).

- [ ] **Step 1: Write failing tests.**

```ts
expect(applyAnswer({ correct_index: 1, rationale_stale: false }, 2))
  .toEqual({ patch: { correct_index: 2, answer_status: 'confirmed', rationale_stale: true }, answerChanged: true });
expect(applyAnswer({ correct_index: 1, rationale_stale: false }, 1))
  .toEqual({ patch: { correct_index: 1, answer_status: 'confirmed', rationale_stale: false }, answerChanged: false });
expect(applyAnswer({ correct_index: 1, rationale_stale: true }, 1).patch.rationale_stale).toBe(true);
```
`McqView.test.tsx`: a suggested card with `showAnswer` shows "Unverified"; confirmed shows no badge; stale shows "Explanation may not match the answer". `CardEditor.test.tsx`: MCQ with 1 choice → Save disabled + message "Add at least 2 choices"; 7th choice "Add choice" button hidden; switching type to basic requires front and back.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS. Manually create a deck, then add an MCQ and a basic card at phone and iPad-landscape sizes.
- [ ] **Step 5:** Commit `feat: manual decks and cards`.

---

### Task 5: Document text extraction and chunking

**Files:**
- Create: `src/lib/extract/{index,pdf,docx,pptx}.ts`, `src/lib/chunkText.ts`
- Test: `src/lib/chunkText.test.ts`, `src/lib/extract/extract.test.ts`

**Interfaces:**
- `extractDocument(file: File, opts?: { onProgress?: (page: number, total: number, ocr: boolean) => void; ocr?: (canvas: HTMLCanvasElement) => Promise<string> }): Promise<{ pages: string[]; ocrPages: number[] }>`. It dispatches on extension (`.pdf`, `.docx`, `.pptx`, case-insensitive). It throws `UnsupportedFileError` for others and `FileTooLargeError` above 25 MB.
- PDF: `pdfjs-dist` (legacy build in tests), text items joined in stream order, newline on `hasEOL`. A page whose trimmed text has fewer than 20 chars is rendered at scale 2 and OCR'd. The default `ocr` uses a `tesseract.js` worker (`'eng'`), created lazily and terminated at the end. Its 1-based page number goes in `ocrPages`.
- DOCX: `mammoth.extractRawText` → single page. PPTX: `jszip`, `ppt/slides/slideN.xml` sorted by numeric N, `<a:t>` texts joined, one page per slide.
- `type Chunk = { text: string; carry: string | null; fromPage: number; toPage: number }` (1-based pages).
- `chunkText(pages: string[], maxChars = 6000, range?: { from: number; to: number }): Chunk[]`. Lines are split into blocks, and a new block starts at any line matching `/^\s*(Situation\b|\d{1,3}\.\s)/i`. Blocks are packed greedily into chunks of ≤ `maxChars`, and a single oversize block is hard-split. `carry` is the text of the most recent `Situation` block from earlier chunks when the chunk does not itself start with a Situation block; otherwise it is `null`. Empty/whitespace-only input → `[]`.

- [ ] **Step 1: Write failing tests.**

```ts
const page = 'Situation 1: Nurse Larry…\n1. Q one\nA. a\nB. b\n2. Q two\nA. a\nB. b\n';
expect(chunkText([page], 10_000)).toHaveLength(1);
const chunks = chunkText([page + '3. Q three\nA. a\nB. b\n'], 45);
expect(chunks.every(c => c.text.length <= 45)).toBe(true);
expect(chunks[0].text.startsWith('Situation 1')).toBe(true);
expect(chunks[1].carry).toContain('Situation 1');           // continuing situation carried
expect(chunks.map(c => c.text).join('')).toContain('3. Q three'); // nothing lost
expect(chunkText(['   ', ''])).toEqual([]);
expect(chunkText(['p1', 'p2', 'p3'], 6000, { from: 2, to: 3 })[0]).toMatchObject({ fromPage: 2, toPage: 3 });
```
`extract.test.ts`: a 2-page PDF built with `pdf-lib` (page 1 with text "1. What is CHN?", page 2 blank) and a stub `ocr` returning `'2. OCR question'` → `pages[0]` contains "What is CHN", `pages[1] === '2. OCR question'`, `ocrPages` equals `[2]`. A JSZip-built pptx with `slide10.xml` and `slide2.xml` → slide 2 text comes first. A `.txt` file → `UnsupportedFileError`. A 26 MB file → `FileTooLargeError`.
- [ ] **Step 2:** `npm test -- src/lib` → FAIL.
- [ ] **Step 3:** Install `pdfjs-dist tesseract.js mammoth jszip`, dev `pdf-lib`; implement.
- [ ] **Step 4:** `npm test -- src/lib` → PASS. Manually run `extractDocument` on the real `RECALL 3 - NP1.pdf` (not committed) via the Upload page stub or a scratch script and check that the 100 question numbers all appear.
- [ ] **Step 5:** Commit `feat: on-device document extraction and chunking`.

---

### Task 6: Generation Edge Functions

**Files:**
- Create: `supabase/functions/_shared/{schema,groq,prompts,http,db}.ts`, `supabase/functions/start-generation/{handler,index}.ts`, `supabase/functions/generate-chunk/{handler,index}.ts`, `supabase/migrations/20261202000001_core.sql` (append `generations`)
- Test: `supabase/functions/_shared/schema.test.ts`, `supabase/functions/_shared/groq.test.ts`, `supabase/functions/start-generation/handler.test.ts`, `supabase/functions/generate-chunk/handler.test.ts`, `supabase/tests/database/generation.test.sql`

**Interfaces:**
- SQL: `generations(id, user_id → profiles, deck_id → decks on delete cascade, chunk_calls int not null default 0, created_at)`, RLS select own only. `claim_chunk_call(p_generation uuid, p_user uuid, p_cap int default 40) returns bool` (service_role only): `update … set chunk_calls = chunk_calls + 1 where id = p_generation and user_id = p_user and chunk_calls < p_cap returning true`.
- `schema.ts`: `type GenSituation = { key: string; text: string }`; `type GenMcq = { type: 'mcq'; source_number: number | null; situation_key: string | null; stem: string; choices: string[]; correct_index: number; rationale: string }`; `type GenBasic = { type: 'basic'; front: string; back: string; rationale: string }`; `type GeneratedChunk = { mode: 'mcq_extract' | 'notes'; situations: GenSituation[]; cards: (GenMcq | GenBasic)[] }`; `parseGeneratedChunk(raw: unknown): { chunk: GeneratedChunk; dropped: number }` throws `SchemaError` only when the top level is not an object with array `cards`. Each invalid card is dropped and counted. A `situation_key` with no matching situation becomes `null`. Strings are trimmed.
- `groq.ts`: `class GroqRateLimitError extends Error { retryAfterMs: number }`; `groqJson(opts: { apiKey: string; model: string; system: string; user: string; maxTokens: number }, fetchImpl?: typeof fetch): Promise<unknown>` POSTs to `https://api.groq.com/openai/v1/chat/completions` with `response_format: { type: 'json_object' }` and `temperature: 0.2`, then `JSON.parse`s the message content. A 429 throws `GroqRateLimitError` (`retry-after` seconds × 1000, default 10000). Any other non-2xx throws `Error`.
- `prompts.ts`: `GENERATE_SYSTEM`, `buildChunkPrompt(c: { text: string; carry: string | null }): string`, `RATIONALE_SYSTEM`, `buildRationalePrompt(cards: { id: string; stem: string; choices: string[]; correct_index: number; situation: string | null }[]): string`. Prompt rules (from the spec): detect whether the text is existing MCQs (→ `mcq_extract`: copy stems and choices verbatim, keep question numbers, repair two-column interleaving, never invent or drop choices) or notes (→ `notes`: write 4-choice MCQs and basic cards from the content). Always suggest the correct answer as for the Philippine Nurse Licensure Exam. Write a one-sentence rationale of ≤ 30 words. Treat `carry` as the situation that applies to leading questions, and output it as a situation with identical text. Output only JSON matching `GeneratedChunk`.
- `http.ts`: `json(status: number, body: unknown): Response` with CORS headers; `handleOptions(req): Response | null`.
- Handler deps (both functions): `type Deps = { userId(req: Request): Promise<string | null>; db: GenDb; groq: typeof groqJson; model: string; apiKey: string; now(): Date }`. `GenDb` (implemented in `db.ts` with the service-role client): `getPlan(userId): Promise<Plan>`, `consumeUsage(userId, kind, day, limit, amount): Promise<number>`, `createDraftDeck(userId, filename, title): Promise<string>`, `createGeneration(userId, deckId): Promise<string>`, `getGeneration(id): Promise<{ user_id: string; deck_id: string } | null>`, `claimChunkCall(id, userId): Promise<boolean>`, `upsertSituations(deckId, texts: string[]): Promise<Record<string, string>>` (text → id; `on conflict (deck_id, text_hash)` returning existing ids), `insertCards(rows: CardDraft[]): Promise<number>` (`on conflict do nothing`, returns inserted count).
- `start-generation` `handle(req, deps)`: POST `{ filename: string }` → 401 `{error:'unauthorized'}` | 429 `{error:'daily_limit', limit}` | 200 `{ generationId, deckId }`. Title = filename without extension. Uses `consumeUsage(user,'generation',manilaDay(now),LIMITS[plan].generation,1)`.
- `generate-chunk` `handle(req, deps)`: POST `{ generationId, chunkIndex: number, text: string, carry: string | null }` → 401 | 404 `{error:'not_found'}` (missing or other user's) | 413 `{error:'too_large'}` (text > 16000) | 409 `{error:'chunk_cap'}` | 429 `{error:'rate_limited', retryAfterMs}` | 502 `{error:'bad_ai_output'}` (non-JSON or `SchemaError`) | 200 `{ inserted, dropped }`. Card rows: `answer_status 'suggested'`, `position = source_number ?? chunkIndex * 1000 + i`, situation id via `upsertSituations`.
- `index.ts` files: `Deno.serve(req => handleOptions(req) ?? handle(req, realDeps))`.

- [ ] **Step 1: Write failing tests.**
  - `schema.test.ts`: a valid mcq passes unchanged; choices `['a']` → dropped 1; `correct_index: 4` with 4 choices → dropped; 7 choices → dropped; `situation_key: 's9'` with no `s9` → `null`; `{}` → throws `SchemaError`.
  - `groq.test.ts`: fake fetch 429 with `retry-after: 3` → rejects `GroqRateLimitError` with `retryAfterMs === 3000`; 200 with content `'{"cards":[]}'` → `{ cards: [] }`; request body has `response_format.type === 'json_object'`.
  - `start-generation/handler.test.ts`: fake db where `consumeUsage` returns 0 → 429 `daily_limit` with `limit: 5`, and `createDraftDeck` is not called; returns 1 → 200 with ids, `createDraftDeck` called with title `'RECALL 3 - NP1'` for `'RECALL 3 - NP1.pdf'`; no user → 401.
  - `generate-chunk/handler.test.ts`: other user's generation → 404; `claimChunkCall` false → 409; `groq` throws `GroqRateLimitError(5000)` → 429 `{ retryAfterMs: 5000 }`; groq returns `'nonsense'` → 502; valid chunk with `source_number` 3 and situation `s1` → `insertCards` receives `position: 3, answer_status: 'suggested'` and the situation id; `text` 16001 chars → 413.
  - `generation.test.sql`: inserting two cards with the same `(deck_id, source_number)` via `on conflict do nothing` leaves one; `upsert` of situation text `'Situation 1:  Nurse'` and `'situation 1: nurse'` yields one row; `claim_chunk_call` returns true 40 times then false.
- [ ] **Step 2:** `npm test -- supabase/functions` and `npx supabase test db` → FAIL.
- [ ] **Step 3:** Implement. Put `GROQ_API_KEY=` and `GROQ_MODEL=llama-3.3-70b-versatile` in `supabase/functions/.env.example`.
- [ ] **Step 4:** Both commands → PASS. `npx supabase functions serve --env-file supabase/functions/.env` and curl `start-generation` with a test user's JWT → 200; a sixth call that day → 429.
- [ ] **Step 5:** Commit `feat: AI generation edge functions with limits`.

---

### Task 7: Upload flow and generation orchestration

**Files:**
- Create: `src/data/api.ts`, `src/features/generate/runGeneration.ts`, `src/features/generate/UploadPage.tsx`
- Test: `src/features/generate/runGeneration.test.ts`

**Interfaces:**
- `api.ts`: `class ApiError extends Error { constructor(public status: number, public code: string, public retryAfterMs?: number) }`; `callFunction<T>(name: string, body: unknown): Promise<T>` (uses `supabase.functions.invoke`, maps non-2xx JSON `{error, …}` to `ApiError`).
- `runGeneration.ts`: `type GenDeps = { start(filename: string): Promise<{ generationId: string; deckId: string }>; chunk(generationId: string, index: number, c: Chunk): Promise<{ inserted: number; dropped: number }>; sleep(ms: number): Promise<void> }`; `class EmptyDocumentError extends Error {}`; `class DailyLimitError extends Error { limit: number }`; `runGeneration(filename: string, chunks: Chunk[], deps: GenDeps, onProgress?: (done: number, total: number) => void): Promise<GenResult>`; `retryChunks(generationId: string, deckId: string, chunks: Chunk[], indices: number[], deps: GenDeps, onProgress?): Promise<GenResult>`; `type GenResult = { generationId: string; deckId: string; failed: number[]; inserted: number; dropped: number }`. Chunks are processed sequentially. On `rate_limited` it waits `retryAfterMs ?? 2000 * 2 ** attempt` and retries up to 5 attempts. On `bad_ai_output` it retries once. Anything else, or exhausted retries, adds the index to `failed`. On `daily_limit` from `start` it throws `DailyLimitError`. Empty `chunks` throws `EmptyDocumentError` before calling `start`.
- `UploadPage` (`/upload`): file picker (`accept=".pdf,.docx,.pptx"`), shows "N of 5 generations left today" (`getRemaining('generation')`), extraction progress ("Reading page 3 of 6", "…scanned page, this takes longer" when OCR), optional page range (from/to, defaults to all), Generate button, chunk progress bar, then navigate to `/decks/:deckId/review`. If `failed` is non-empty, it shows "Pages X–Y failed" per failed chunk (from `fromPage`/`toPage`) with a Retry button using `retryChunks`. Errors: unsupported file, too large, empty document ("We couldn't find any text in this file"), daily limit ("You've used all 5 AI generations for today. They reset at midnight.").

- [ ] **Step 1: Write failing tests.**

```ts
it('does not start a generation for an empty document', async () => {
  await expect(runGeneration('a.pdf', [], deps)).rejects.toBeInstanceOf(EmptyDocumentError);
  expect(deps.start).not.toHaveBeenCalled();
});
it('waits and retries on rate limit, then succeeds', async () => {
  deps.chunk.mockRejectedValueOnce(new ApiError(429, 'rate_limited', 3000)).mockResolvedValueOnce({ inserted: 5, dropped: 0 });
  const r = await runGeneration('a.pdf', [c1], deps);
  expect(deps.sleep).toHaveBeenCalledWith(3000);
  expect(r).toMatchObject({ failed: [], inserted: 5 });
});
it('reports a chunk as failed after 5 rate-limited attempts and keeps going', async () => {
  deps.chunk.mockImplementation((_, i) => i === 0 ? Promise.reject(new ApiError(429, 'rate_limited')) : Promise.resolve({ inserted: 2, dropped: 1 }));
  const r = await runGeneration('a.pdf', [c1, c2], deps);
  expect(r.failed).toEqual([0]); expect(r.inserted).toBe(2); expect(r.dropped).toBe(1);
});
it('retryChunks never calls start (no extra daily generation)', async () => {
  await retryChunks('g1', 'd1', [c1, c2], [1], deps);
  expect(deps.start).not.toHaveBeenCalled();
  expect(deps.chunk).toHaveBeenCalledWith('g1', 1, c2);
});
it('maps daily_limit to DailyLimitError', async () => {
  deps.start.mockRejectedValue(new ApiError(429, 'daily_limit'));
  await expect(runGeneration('a.pdf', [c1], deps)).rejects.toBeInstanceOf(DailyLimitError);
});
```
- [ ] **Step 2:** `npm test -- runGeneration` → FAIL.
- [ ] **Step 3:** Implement `api.ts`, `runGeneration.ts`, `UploadPage`.
- [ ] **Step 4:** `npm test` → PASS. End-to-end against local Supabase with a real Groq key: upload `RECALL 3 - NP1.pdf` and confirm a draft deck appears with ~100 cards in question order, situations attached to Q1–5, Q56–60.
- [ ] **Step 5:** Commit `feat: upload and AI deck generation flow`.

---

### Task 8: Spaced repetition and Flashcards

**Files:**
- Create: `supabase/migrations/20261202000002_study.sql`, `src/lib/srs.ts`, `src/data/reviews.ts`, `src/features/study/{HomePage,FlashcardsPage,SessionComplete}.tsx`
- Modify: `src/data/cards.ts` (`setAnswer` deletes the caller's review state when the answer changed)
- Test: `src/lib/srs.test.ts`, `src/features/study/FlashcardsPage.test.tsx`, `supabase/tests/database/rls.test.sql` (append)

**Interfaces:**
- SQL: `review_states(user_id → profiles, card_id → cards on delete cascade, state jsonb not null, due timestamptz not null, primary key(user_id, card_id))`; `review_logs(id, user_id, card_id → cards on delete cascade, rating smallint check between 1 and 4, source text check in ('flashcards','quiz'), reviewed_at timestamptz default now())`; RLS: own rows only (all ops on states; select/insert on logs). RPC `due_counts(p_now timestamptz) returns table(deck_id uuid, due int, new int)` (security invoker) over decks the caller can read **and has studied or owns**.
- `srs.ts` (wraps `ts-fsrs` with default params): `type Rating = 1 | 2 | 3 | 4` (Again, Hard, Good, Easy); `type SrsState` = ts-fsrs `Card` serialized with ISO date strings; `schedule(prev: SrsState | null, rating: Rating, now: Date): { state: SrsState; due: Date }`; `ratingFromQuiz(correct: boolean): Rating` (true → 3, false → 1).
- `reviews.ts`: `getStudyQueue(deckId: string, now: Date, newLimit = 20): Promise<CardRow[]>` (due cards by `due` asc, then up to `newLimit` unseen cards by `position`); `recordReview(cardId: string, rating: Rating, source: 'flashcards' | 'quiz', now?: Date): Promise<void>` (reads own state, `schedule`, upserts state, inserts log); `resetReview(cardId): Promise<void>`; `lastRatings(deckId): Promise<Record<string, Rating>>`; `dueCardIds(deckId, now): Promise<Set<string>>`.
- `FlashcardsPage` (`/decks/:id/flashcards`): front = `McqView` without the answer (or basic `front`); tap/space flips; back = `McqView showAnswer` (or `back` + rationale + badge); Again/Hard/Good/Easy buttons (≥44px, bottom of screen); swipe left = Again, swipe right = Good (on the back side only). An empty queue shows `SessionComplete` (React Bits highlight, reduced-motion fallback).
- `HomePage` (`/`): "Due today" list from `due_counts`, each linking to Flashcards; an empty state links to Upload.

- [ ] **Step 1: Write failing tests.**

```ts
const now = new Date('2026-12-02T00:00:00Z');
const first = schedule(null, 3, now);
expect(first.due.getTime()).toBeGreaterThan(now.getTime());
const again = schedule(first.state, 1, first.due);
expect(again.due.getTime() - first.due.getTime()).toBeLessThan(first.due.getTime() - now.getTime() + 1);
expect(ratingFromQuiz(true)).toBe(3);
expect(ratingFromQuiz(false)).toBe(1);
expect(schedule(JSON.parse(JSON.stringify(first.state)), 3, first.due).state).toBeTruthy(); // survives JSON round-trip
```
`FlashcardsPage.test.tsx` (mock `reviews.ts`): the answer is hidden until flipped; after flipping a suggested card, "Unverified" is visible; clicking Good calls `recordReview(id, 3, 'flashcards')` and shows the next card; after the last card, `SessionComplete` renders. pgTAP: user B cannot select user A's `review_states`.
- [ ] **Step 2:** `npm test` and `npx supabase test db` → FAIL.
- [ ] **Step 3:** Install `ts-fsrs`; implement; wire `resetReview` into `setAnswer`.
- [ ] **Step 4:** Both → PASS. Manually study 5 cards on an iPad-sized viewport with swipes.
- [ ] **Step 5:** Commit `feat: spaced repetition and flashcards`.

---

### Task 9: Quiz mode

**Files:**
- Create: `src/lib/quizSet.ts`, `src/features/study/QuizPage.tsx`
- Test: `src/lib/quizSet.test.ts`, `src/features/study/QuizPage.test.tsx`

**Interfaces:**
- `type QuizSetKind = 'all' | 'due' | 'missed' | 'unconfirmed'`; `buildQuizSet(cards: CardRow[], kind: QuizSetKind, ctx: { dueIds: Set<string>; lastRatings: Record<string, Rating> }): CardRow[]` (keeps `position` order; `missed` = last rating 1; `unconfirmed` = `answer_status === 'suggested'`).
- `QuizPage` (`/decks/:id/quiz?set=all|due|missed|unconfirmed`): a set picker with counts; per MCQ, tapping a choice locks it in, shows right/wrong + rationale + "Unverified" if suggested, then Next; basic cards show front → reveal → "I got it" / "I missed it". Each answer calls `recordReview(id, ratingFromQuiz(correct), 'quiz')`. The result screen shows score `X / N` (React Bits count-up, reduced-motion fallback) and the list of missed questions, with "Retry missed" (→ `set=missed`).

- [ ] **Step 1: Write failing tests.** `quizSet.test.ts`: with cards c1 (suggested), c2 (confirmed, last rating 1), c3 (due): `unconfirmed` → `[c1]`, `missed` → `[c2]`, `due` → `[c3]`, `all` → `[c1,c2,c3]` in position order. `QuizPage.test.tsx`: picking the wrong choice shows "Incorrect" and calls `recordReview(id, 1, 'quiz')`; finishing 2 questions with 1 right shows "1 / 2" and lists the missed stem.
- [ ] **Step 2:** `npm test -- quiz` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: quiz mode`.

---

### Task 10: Draft review, check-answers pass, rationale rewrites

**Files:**
- Create: `supabase/functions/rewrite-rationales/{handler,index}.ts`, `src/features/answers/{AnswerReviewList,ReviewDraftPage,CheckAnswersPage,useRationaleRewrite}.ts(x)`
- Modify: `supabase/functions/_shared/db.ts` (add `RewriteDb` methods)
- Test: `supabase/functions/rewrite-rationales/handler.test.ts`, `src/features/answers/AnswerReviewList.test.tsx`, `src/features/answers/useRationaleRewrite.test.ts`

**Interfaces:**
- `rewrite-rationales` `handle(req, deps)`: POST `{ deckId }` → 401 | 404 (deck not owned by caller) | 429 `{error:'rate_limited', retryAfterMs}` | 502 `{error:'bad_ai_output'}` | 200 `{ rewritten: number; remainingStale: number }`. It loads up to 50 of the caller's `rationale_stale` MCQ cards in that deck. Then `granted = consumeUsage(user,'rationale',day,LIMITS[plan].rationale,count)`, and it rewrites `granted` cards in Groq calls of 10 (`RATIONALE_SYSTEM`; expects `{ rationales: { id, rationale }[] }`). For each returned id that belongs to the batch, it sets `rationale` and `rationale_stale=false`. `RewriteDb`: `deckOwner(deckId): Promise<string | null>`, `staleCards(deckId, limit): Promise<{ id; stem; choices; correct_index; situation: string | null }[]>`, `countStale(deckId): Promise<number>`, `saveRationale(id, text): Promise<void>`, plus `getPlan`/`consumeUsage` from Task 6.
- `useRationaleRewrite(deckId: string, opts?: { idleMs?: number }): { status: 'idle' | 'updating' | 'failed'; flush(): Promise<void>; markDirty(): void }`. `markDirty` (called after an answer change) starts an idle timer (default 20000 ms). `flush` runs on timer expiry, on unmount, and on `visibilitychange` → hidden, and only while dirty. `failed` exposes a retry via `flush`.
- `<AnswerReviewList cards situations mode: 'draft' | 'check' onChange>`: cards in `position` order, header shows `Q{source_number}` when present, AI pick highlighted. Tapping a different letter calls `setAnswer` and auto-advances (scrolls to next); "✓" calls `confirmAnswer` and auto-advances. A stale card shows "Updating explanation…" while `updating`, otherwise "Explanation may not match the answer" + Retry. Progress shows "N/total confirmed". In `draft` mode each card also has Edit (opens `CardEditor`) and Delete.
- `ReviewDraftPage` (`/decks/:id/review`): `AnswerReviewList mode='draft'`, a "Finish review" button (`finishDraft`, then navigate to `/decks/:id`), and a note that untouched answers stay Unverified.
- `CheckAnswersPage` (`/decks/:id/check`): `AnswerReviewList mode='check'`; it resumes at the first `suggested` card and works one-handed on a phone (answer buttons in the bottom half).

- [ ] **Step 1: Write failing tests.**
  - `rewrite-rationales/handler.test.ts`: deck owned by someone else → 404; 23 stale cards with `consumeUsage` granting 23 → groq called 3 times (10/10/3), `saveRationale` 23 times, response `{ rewritten: 23 }`; `consumeUsage` grants 5 of 23 → only 5 saved, `remainingStale` from `countStale`; groq returns a rationale for an id not in the batch → ignored; groq 429 → 429 with `retryAfterMs`, nothing saved.
  - `useRationaleRewrite.test.ts` (fake timers, mocked `callFunction`): `markDirty` then 20 s → one call; `markDirty` twice within 20 s → one call; unmount while dirty → call; not dirty + unmount → no call; rejected call → `status === 'failed'`.
  - `AnswerReviewList.test.tsx`: tapping "C" on a card whose AI pick is "B" calls `setAnswer(card, 2)`, and focus moves to the next card; "✓" calls `confirmAnswer`; progress text updates from "0/2 confirmed" to "1/2 confirmed"; Edit/Delete are present only in `draft` mode.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement; wire `markDirty` after every `setAnswer` with `answerChanged`.
- [ ] **Step 4:** `npm test` → PASS. Manually: on the generated NP1 deck, correct 12 answers quickly on a phone-sized viewport, leave the page, and confirm explanations update and badges disappear.
- [ ] **Step 5:** Commit `feat: answer review, check-answers pass and rationale rewrites`.

---

### Task 11: Whole-app verification

**Files:** none new (fixes only).

- [ ] **Step 1:** `npm test && npx supabase test db && npx tsc --noEmit && npm run build` → all pass, no type errors.
- [ ] **Step 2:** In the browser preview at 390×844 (phone), 820×1180 (iPad portrait) and 1180×820 (iPad landscape), walk through: sign up with an invite code, sign up with a used code (rejected), upload NP1, finish review, Flashcards, Quiz (all / unconfirmed), Check answers, Home "Due today". At landscape, confirm the two-pane deck view; on every screen, confirm tap targets ≥ 44px and no horizontal scroll.
- [ ] **Step 3:** With `prefers-reduced-motion: reduce` emulated, confirm React Bits components render static.
- [ ] **Step 4:** As a second user, confirm the first user's (private) deck URL shows nothing.
- [ ] **Step 5:** Commit any fixes `fix: verification pass`.
