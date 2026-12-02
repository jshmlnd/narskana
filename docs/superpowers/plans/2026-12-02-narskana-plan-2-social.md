# NarsKaNa Plan 2 — Profiles, Sharing, Reports & Admin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Users can make decks Public or Private (with a copyright warning for review-center material), share deck links, view other users' profiles and public decks, study or import them, and report decks; the owner has an admin page for invite codes, reports and unlisting.

**Architecture:** Builds on Plan 1 (React + Vite SPA, Supabase Postgres with RLS, no new Edge Functions). Every rule that protects data lives in Postgres: check constraints, column-level grants, RLS policies, and `security definer` functions that check `is_admin()`. Importing a deck is one SQL function, so it is atomic. Avatars go in a public Supabase Storage bucket, and each user can write only their own folder.

**Tech Stack:** Same as Plan 1 (React 18, TypeScript, Vite, Tailwind 3, React Router 6, supabase-js 2, Vitest + Testing Library, Supabase CLI + pgTAP). Nothing new.

**Spec:** `docs/superpowers/specs/2026-12-02-narskana-design.md` (sections 5.2, 5.3 confirmation count, 5.7, 5.12)

**Starts from:** `main` at the Plan 1 merge (`828cfa1`). Plan 1 migrations `20261202000001_core.sql` and `20261202000002_study.sql` are treated as shipped: **do not edit them**; all schema changes go in new migrations.

## Global Constraints

- Login is still required everywhere. Share links are plain deck URLs (`/decks/:id`); logged-out visitors go to `/login` and come back afterwards (Plan 1 `RequireAuth` already passes `state.from`).
- Decks default Private. A deck can be Public only when `draft = false` and `unlisted_by_admin = false`, enforced by a check constraint.
- Making a deck with `source in ('upload','import')` Public requires ticking the warning, which reads exactly: "This deck may contain your review center's copyrighted material. Only make it public if you have the right to share it."
- Only the deck owner can change answers, cards or visibility. Everyone else can view, study (Flashcards and Quiz with their own spaced-repetition schedule) and import.
- An imported copy is Private, `source = 'import'`, `imported_from = <original id>`, and has independent cards, situations and answer statuses (copied as they are). Its title is the original's title, unchanged.
- Public decks show the owner's confirmation count as "X/Y confirmed".
- Admin = `profiles.role = 'admin'`. The role is set only by SQL. Admin actions go through `security definer` functions that raise `forbidden` for non-admins.
- Unlisting forces the deck Private and sets `unlisted_by_admin = true`. The owner keeps the deck and sees "Unlisted by admin", and cannot make it Public again until an admin clears the flag.
- Report reasons: `copyright`, `wrong_answers`, `inappropriate`, `other`. The note is optional, at most 500 chars. Each user can have at most one open report per deck.
- Profiles: `username` matches `^[a-z0-9_]{3,24}$` (Plan 1), `display_name` ≤ 50 chars, `bio` ≤ 280 chars. Avatars are PNG, JPEG or WebP, ≤ 2 MB, stored at `avatars/<user id>/<file>`.
- Mobile-first rules from Plan 1 still apply: tap targets ≥ 44px, no horizontal scroll at 375px, two-pane layout only at ≥1024px.

## Review Focus

1. **A deck owner calls the API directly to make an admin-unlisted or draft deck Public, or to clear `unlisted_by_admin`.** Expect it to be rejected (check constraint plus column grants; pgTAP in Task 1).
2. **A non-admin calls admin functions, reads reports, or writes invite codes.** Expect `forbidden` or no rows (pgTAP in Task 2).
3. **Importing a deck whose situations are shared by several cards.** Expect each situation copied once and every card linked to the copied situation, not the original (pgTAP in Task 1).
4. **Someone opens a share link to a Private, unlisted or nonexistent deck.** Expect the same "This deck isn't available" for all three, so nothing leaks (component test in Task 4).
5. **A deck goes Private or is unlisted while someone else is studying it.** Expect it to drop out of their Home "Due today", Explore and the owner's public profile. Their own review rows stay but give access to nothing (pgTAP in Task 1).

---

## File Structure

```
supabase/migrations/20261203000001_social.sql   – deck guards, column grants, import_deck, deck_card_counts view, profile limits
supabase/migrations/20261203000002_admin.sql    – is_admin, reports, admin functions, invite-code admin policies
supabase/migrations/20261203000003_avatars.sql  – avatars bucket + storage policies
supabase/tests/database/{social,admin,avatars}.test.sql
src/data/types.ts            (modify: DeckRow + unlisted_by_admin, imported_from; ProfileRow)
src/data/decks.ts            (modify: setVisibility, importDeck, getDeckView, listPublicDecks, searchPublicDecks, cardCounts)
src/data/profiles.ts         – profile reads/updates, avatar upload, user search
src/data/reports.ts          – reportDeck
src/data/admin.ts            – admin RPC wrappers
src/app/useMe.ts             – current user's profile (id, username, role)
src/app/AppShell.tsx         (modify: Explore + Profile tabs; Admin for admins)
src/app/routes.tsx           (modify)
src/features/decks/VisibilityControl.tsx  (+ .test.tsx)
src/features/decks/ShareButton.tsx
src/features/decks/DeckPage.tsx           (modify: owner vs visitor)
src/features/decks/PublicDeckView.tsx     (+ .test.tsx)
src/features/decks/ReportDialog.tsx       (+ .test.tsx)
src/features/decks/DeckTile.tsx           – shared tile for profile/explore
src/features/profiles/{ProfilePage,EditProfileForm}.tsx (+ EditProfileForm.test.tsx)
src/features/explore/ExplorePage.tsx      (+ .test.tsx), src/lib/likePattern.ts (+ .test.ts)
src/features/admin/{AdminPage,ReportsPanel,InvitesPanel}.tsx (+ ReportsPanel.test.tsx)
src/features/answers/{CheckAnswersPage,ReviewDraftPage}.tsx (modify: owner-only guard)
```

---

### Task 1: Deck guards, import, counts (schema)

**Files:**
- Create: `supabase/migrations/20261203000001_social.sql`
- Test: `supabase/tests/database/social.test.sql`

**Interfaces (SQL):**
- `decks` gains `unlisted_by_admin boolean not null default false` and `imported_from uuid references decks(id) on delete set null`. Constraint `public_only_when_listed check (visibility = 'private' or (not draft and not unlisted_by_admin))`.
- Column grants on `decks`: `revoke update on public.decks from authenticated`, then `grant update (title, description, subject, visibility, draft) on public.decks to authenticated`. Plan 1's `updateDeck` and `finishDraft` touch only those columns, and the `updated_at` trigger still works.
- `profiles` gains `display_name_len check (char_length(display_name) <= 50)` and `bio_len check (char_length(bio) <= 280)`.
- View `public.deck_card_counts with (security_invoker = true)`: `select deck_id, count(*)::int as card_count, count(*) filter (where answer_status = 'confirmed')::int as confirmed_count from cards group by deck_id`.
- `import_deck(p_deck uuid) returns uuid`, `security invoker`, plpgsql. It raises `not_found` unless the caller can read the deck and the deck is public, or the caller owns it. It inserts the copy (owner `auth.uid()`, same title/description/subject, `source 'import'`, `imported_from p_deck`, private, not draft). It copies situations and keeps a mapping from old id to new id (insert … returning into a temp mapping, or a CTE with `row_number()`). Then it copies cards with `situation_id` remapped, and every column kept except `id`, `deck_id`, `updated_at`. It returns the new deck id.

- [ ] **Step 1: Write failing pgTAP** `social.test.sql`. Two users A and B, as in Plan 1 tests.
  - A cannot `update decks set visibility = 'public'` on a `draft = true` deck: `throws_ok(…, '23514')`.
  - With `unlisted_by_admin = true` (set as superuser), A's switch to public throws `23514`.
  - A's `update decks set unlisted_by_admin = false` throws `42501`.
  - A's `update decks set title = 'x'` lives.
  - A public deck of A has 3 cards. Two of them share one situation, and one card is `confirmed`. As B, `select import_deck(<id>)` returns a new id, and the copy has `owner_id = B`, `source = 'import'`, `imported_from = <id>`, `visibility = 'private'`. Within the copy there are 3 cards, 1 situation row, both situation-linked cards point at the **new** situation id, and the confirmed count is 1.
  - B's `import_deck(<A private deck>)` throws `not_found`.
  - As B, `deck_card_counts` returns `(3, 1)` for A's public deck and no row for A's private deck.
  - After A sets the public deck private, B's `due_counts(now())` has no row for it, even though B has a `review_states` row there.
- [ ] **Step 2:** `npx supabase test db` → FAIL (columns and functions are missing).
- [ ] **Step 3:** Write the migration.
- [ ] **Step 4:** `npx supabase db reset && npx supabase test db` → PASS (all files, Plan 1 tests included).
- [ ] **Step 5:** Commit `feat: deck visibility guards, import and counts`.

---

### Task 2: Reports, admin functions, invite admin (schema)

**Files:**
- Create: `supabase/migrations/20261203000002_admin.sql`
- Test: `supabase/tests/database/admin.test.sql`

**Interfaces (SQL):**
- `is_admin() returns boolean`, stable, security definer: `exists (select 1 from profiles where id = auth.uid() and role = 'admin')`.
- `reports(id uuid pk, deck_id → decks on delete cascade, reporter_id → profiles on delete cascade default auth.uid(), reason text check in ('copyright','wrong_answers','inappropriate','other'), note text check (char_length(note) <= 500), status text not null default 'open' check in ('open','dismissed','actioned'), created_at)`. Partial unique index on `(deck_id, reporter_id) where status = 'open'`. RLS:
  - Insert with check `reporter_id = auth.uid()`, and the deck is public and not owned by the caller.
  - Select own rows only.
  - No update or delete policies.
- `invite_codes` gets admin policies for select, insert and update, `using/with check (is_admin())`. Delete is not allowed; disable codes instead.
- `admin_list_reports() returns table (id uuid, deck_id uuid, deck_title text, deck_owner text, reporter text, reason text, note text, status text, created_at timestamptz, deck_unlisted boolean)`. Owner and reporter are usernames. Ordered with open first, then newest. Raises `forbidden` unless `is_admin()`.
- `admin_resolve_report(p_report uuid, p_action text) returns void`, where `p_action in ('dismiss','unlist')`:
  - `dismiss` sets that report's status to `dismissed`.
  - `unlist` sets the deck to `visibility = 'private'` and `unlisted_by_admin = true`, and sets every open report on that deck to `actioned`.
  - It raises `forbidden` for non-admins.
- `admin_clear_unlist(p_deck uuid) returns void` sets `unlisted_by_admin = false`, leaving the deck Private. It raises `forbidden` for non-admins.
- All three admin functions are `security definer set search_path = public`, with execute granted to `authenticated` (they check the role themselves).

- [ ] **Step 1: Write failing pgTAP** `admin.test.sql`. Users: owner O, reporter R, admin M (with `role` set to `'admin'` as superuser).
  - R reports O's public deck, which lives.
  - A second open report by R on the same deck throws `23505`.
  - R reporting O's private deck throws `42501`, and so does O reporting O's own deck.
  - O sees 0 reports. R sees 1.
  - R's `admin_list_reports()` throws `forbidden`. M's returns 1 row with `deck_owner = O's username`.
  - R's `insert into invite_codes` throws `42501`. M's insert lives. M can `update invite_codes set disabled = true`.
  - M's `admin_resolve_report(<id>, 'unlist')` sets the deck to private and unlisted, and the report status to `actioned`.
  - After that, O switching the deck public throws `23514`.
  - M's `admin_clear_unlist(deck)` makes the unlisted flag false, and O's switch to public then lives.
  - R's `admin_resolve_report` throws `forbidden`.
- [ ] **Step 2:** `npx supabase test db` → FAIL.
- [ ] **Step 3:** Write the migration.
- [ ] **Step 4:** `npx supabase db reset && npx supabase test db` → PASS.
- [ ] **Step 5:** Commit `feat: deck reports and admin functions`.

---

### Task 3: Avatars storage (schema)

**Files:**
- Create: `supabase/migrations/20261203000003_avatars.sql`
- Test: `supabase/tests/database/avatars.test.sql`

**Interfaces (SQL):** `insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('avatars', 'avatars', true, 2097152, array['image/png','image/jpeg','image/webp'])`. Policies on `storage.objects` for `authenticated`:
- Insert, update and delete are allowed when `bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text`.
- Select is allowed for `bucket_id = 'avatars'` (the bucket is public anyway).

- [ ] **Step 1: Write failing pgTAP:** as user A, `insert into storage.objects (bucket_id, name, owner_id) values ('avatars', '<A id>/me.png', '<A id>')` lives. As A, inserting at `'<B id>/me.png'` throws `42501`. The bucket row exists with `file_size_limit = 2097152`.
- [ ] **Step 2:** `npx supabase test db` → FAIL.
- [ ] **Step 3:** Write the migration.
- [ ] **Step 4:** `npx supabase db reset && npx supabase test db` → PASS.
- [ ] **Step 5:** Commit `feat: avatar storage bucket`.

---

### Task 4: Owner and visitor deck views, visibility, sharing, import

**Files:**
- Modify: `src/data/types.ts`, `src/data/decks.ts`, `src/features/decks/DeckPage.tsx`, `src/features/answers/CheckAnswersPage.tsx`, `src/features/answers/ReviewDraftPage.tsx`
- Create: `src/app/useMe.ts`, `src/features/decks/{VisibilityControl,ShareButton,PublicDeckView}.tsx`
- Test: `src/features/decks/VisibilityControl.test.tsx`, `src/features/decks/PublicDeckView.test.tsx`

**Interfaces:**
- `types.ts`: `DeckRow` gains `unlisted_by_admin: boolean; imported_from: string | null`. `ProfileRow = { id: string; username: string; display_name: string | null; avatar_url: string | null; bio: string | null; plan: 'free' | 'paid'; role: 'user' | 'admin' }`.
- `useMe(): ProfileRow | null | undefined` (undefined while loading). It reads the signed-in user's profile once, caches it in module scope, and clears the cache on auth state change.
- `decks.ts`:
  - `setVisibility(id: string, v: Visibility): Promise<void>` throws `ApiError(0, 'not_allowed')` when Postgres returns `23514`.
  - `importDeck(id: string): Promise<string>` uses rpc `import_deck`.
  - `getDeckView(id: string): Promise<{ deck: DeckRow; owner: Pick<ProfileRow, 'id' | 'username' | 'display_name' | 'avatar_url'>; counts: { card_count: number; confirmed_count: number } } | null>`. It loads the deck with an embedded `profiles` row and the matching `deck_card_counts` row, and returns null when the deck is not visible.
  - `cardCounts(ids: string[]): Promise<Record<string, { card_count: number; confirmed_count: number }>>`.
- `<VisibilityControl deck onChange(deck)>` is a Private/Public switch (≥ 44px).
  - Switching to Public on a deck with `source` `upload` or `import` opens a confirm sheet with the exact warning text, an unticked checkbox, and a "Make public" button that stays disabled until the box is ticked.
  - A `manual` deck switches with no sheet.
  - If `unlisted_by_admin`, the switch is disabled with the text "Unlisted by admin".
  - If `draft`, it is disabled with "Finish reviewing this deck first".
- `<ShareButton deckId title>` calls `navigator.share({ title, url })` when available, otherwise copies the URL and shows "Link copied". The URL is `${location.origin}/decks/${id}`. It is shown only when the deck is Public.
- `DeckPage`: it loads `getDeckView`. If null, it shows "This deck isn't available." If `owner.id === me.id`, it shows the Plan 1 owner view plus `VisibilityControl`, a `ShareButton`, and an "Imported from …" note when `imported_from` is set. Otherwise it renders `<PublicDeckView>`.
- `<PublicDeckView deck owner counts cards situations>`:
  - Title, a link to the owner (`/u/:username`), and "X/Y confirmed".
  - Buttons: Flashcards, Quiz, Import, Report (the Report dialog itself comes in Task 5; this task renders a button that opens it).
  - A read-only list of card stems, each with an "Unverified" badge where `suggested`.
  - Import calls `importDeck`, then navigates to `/decks/<new id>` and shows "Imported. This copy is yours to edit."
- `CheckAnswersPage` and `ReviewDraftPage`: when the viewer is not the owner, they render "Import this deck to check its answers." with an Import button, and no answer controls.

- [ ] **Step 1: Write failing tests.**
  - `VisibilityControl.test.tsx`, mocking `setVisibility`:
    - Manual deck: clicking Public calls `setVisibility(id, 'public')` immediately.
    - Upload deck: clicking Public shows the exact warning text. "Make public" is disabled. Ticking the box enables it, and clicking calls `setVisibility`.
    - Cancel leaves it Private, with no call.
    - `unlisted_by_admin: true` shows "Unlisted by admin" and a disabled switch.
    - `draft: true` shows "Finish reviewing this deck first".
  - `PublicDeckView.test.tsx`, mocking `importDeck` to resolve `'new1'`:
    - It shows "@owner" linking to `/u/owner` and "2/3 confirmed".
    - There are no "Add card", "Check answers" or "Delete deck" controls.
    - Import calls `importDeck('d1')` and navigates to `/decks/new1`.
  - `DeckPage` with `getDeckView` resolving `null`: it shows "This deck isn't available." (covers Private, unlisted and missing).
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS (check `Test Files` all passed). `npx tsc -p tsconfig.json` is clean. Manually, as two local users: A publishes a manual deck. B opens the link, studies 2 flashcards and imports. B's copy shows in B's Library and is editable. A's deck is unchanged.
- [ ] **Step 5:** Commit `feat: public deck view, visibility, sharing and import`.

---

### Task 5: Report a deck

**Files:**
- Create: `src/data/reports.ts`, `src/features/decks/ReportDialog.tsx`
- Modify: `src/features/decks/PublicDeckView.tsx`
- Test: `src/features/decks/ReportDialog.test.tsx`

**Interfaces:**
- `reportDeck(deckId: string, reason: ReportReason, note: string): Promise<'sent' | 'already_reported'>`. `type ReportReason = 'copyright' | 'wrong_answers' | 'inappropriate' | 'other'`. A Postgres `23505` maps to `'already_reported'`.
- `<ReportDialog deckId onClose>` is a bottom sheet on phones and a centered dialog at `sm` and wider. It has radio options labelled "Copyright (review center material)", "Wrong answers", "Inappropriate" and "Other", a note textarea with `maxLength={500}` and a live counter, and Send (disabled until a reason is picked) and Cancel buttons.
  - On `sent` it shows "Thanks — we'll take a look."
  - On `already_reported` it shows "You've already reported this deck."

- [ ] **Step 1: Write failing tests.**
  - Send is disabled with no reason picked.
  - Picking "Wrong answers", typing a note and sending calls `reportDeck('d1', 'wrong_answers', 'note')` and shows the thanks text.
  - When the mock resolves `'already_reported'`, the dialog shows that text.
  - The counter reads "4/500" after typing "note".
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement and wire the Report button in `PublicDeckView`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: report a deck`.

---

### Task 6: Profiles

**Files:**
- Create: `src/data/profiles.ts`, `src/features/decks/DeckTile.tsx`, `src/features/profiles/{ProfilePage,EditProfileForm}.tsx`
- Modify: `src/app/AppShell.tsx`, `src/app/routes.tsx`, `src/features/decks/LibraryPage.tsx` (use `DeckTile`)
- Test: `src/features/profiles/EditProfileForm.test.tsx`, `src/data/profiles.test.ts`

**Interfaces:**
- `profiles.ts`:
  - `getProfileByUsername(username: string): Promise<ProfileRow | null>`.
  - `updateMyProfile(patch: { username?: string; display_name?: string | null; bio?: string | null; avatar_url?: string | null }): Promise<ProfileRow>`. A Postgres `23505` throws `ApiError(0, 'username_taken')`.
  - `uploadAvatar(file: File): Promise<string>` rejects files over 2 MB or with a type outside png/jpeg/webp (`ApiError(0, 'bad_image')`) before uploading. It uploads to `avatars/<uid>/avatar-<Date.now()>.<ext>` and returns the public URL.
  - `searchProfiles(q: string): Promise<ProfileRow[]>`: up to 10 results on `username` or `display_name` matching `likePattern(q)`.
- `decks.ts` gains `listPublicDecks(ownerId: string): Promise<DeckWithCounts[]>`: public decks, newest first, counts from `cardCounts`.
- `<DeckTile deck counts showOwner?>` is the Plan 1 Library tile, extracted unchanged, plus an optional "@owner" line.
- `ProfilePage` (`/u/:username`) shows the avatar (initial letter on an accent circle when there is none), display name, @username, bio, and a grid of public decks.
  - On your own profile there is an "Edit profile" button, and an empty state reading "Your public decks show up here".
  - On someone else's profile the empty state reads "No public decks yet".
  - An unknown username shows "No one here by that name."
- `<EditProfileForm profile onSaved>` has avatar upload, display name (maxLength 50), username (same regex as sign-up) and bio (maxLength 280 with counter).
  - Errors read "Username: 3–24 lowercase letters, numbers or _.", "That username is taken.", and "Use a PNG, JPEG or WebP image under 2 MB."
- `AppShell` items are Home `/`, Library `/decks`, Explore `/explore`, Upload `/upload`, Me `/u/<my username>`, plus Admin `/admin` when `me.role === 'admin'` (side nav only; on phones Admin appears as a link on the Me page).

- [ ] **Step 1: Write failing tests** `EditProfileForm.test.tsx`, mocking `profiles.ts`:
  - Username "Bad Name" shows the username error and does not call `updateMyProfile`.
  - When `updateMyProfile` rejects with `username_taken`, the form shows "That username is taken."
  - When `uploadAvatar` rejects with `bad_image`, the form shows "Use a PNG, JPEG or WebP image under 2 MB."
  - A valid save calls `updateMyProfile({ username: 'new_name', display_name: 'Ana', bio: 'hi' })`, then `onSaved`.
  - Add `src/data/profiles.test.ts` (mock `../lib/supabase`). `uploadAvatar` with a 3 MB PNG rejects `bad_image`, and so does a 10 KB GIF. Neither calls `storage.from('avatars').upload`. A 10 KB PNG uploads to a path starting `<uid>/avatar-`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS. Manually: upload an avatar at phone size, rename yourself, and check that `/u/<new name>` works and `/u/<old name>` shows "No one here by that name."
- [ ] **Step 5:** Commit `feat: user profiles`.

---

### Task 7: Explore (find decks and people)

**Files:**
- Create: `src/lib/likePattern.ts`, `src/features/explore/ExplorePage.tsx`
- Modify: `src/data/decks.ts`, `src/app/routes.tsx`
- Test: `src/lib/likePattern.test.ts`, `src/features/explore/ExplorePage.test.tsx`

**Interfaces:**
- `likePattern(q: string): string` trims, escapes `\`, `%` and `_` with a backslash, and wraps the result in `%…%`. Empty input returns `'%'`.
- `searchPublicDecks(q: string): Promise<(DeckWithCounts & { owner: Pick<ProfileRow, 'username'> })[]>`: up to 20 public decks with `title ilike likePattern(q)`, newest first. With an empty `q` it returns the 20 newest public decks.
- `ExplorePage` (`/explore`) has a search box (debounced 300 ms) and two sections, "Decks" (using `DeckTile` with `showOwner`) and "People" (avatar + @username linking to `/u/:username`; hidden when `q` is empty). The empty result reads "Nothing found for "<q>"". On phones it is a single column; at ≥1024px decks fill a 3-column grid.

- [ ] **Step 1: Write failing tests.**
  - `likePattern`: `expect(likePattern(' 100%_off\\ ')).toBe('%100\\%\\_off\\\\%')` and `expect(likePattern('')).toBe('%')`.
  - `ExplorePage` with fake timers and mocked data: typing "mat" calls `searchPublicDecks('mat')` once, after 300 ms (not once per keystroke). A result tile shows "@owner". An empty result shows `Nothing found for "mat"`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: explore public decks and people`.

---

### Task 8: Admin page

**Files:**
- Create: `src/data/admin.ts`, `src/features/admin/{AdminPage,ReportsPanel,InvitesPanel}.tsx`
- Modify: `src/app/routes.tsx`
- Test: `src/features/admin/ReportsPanel.test.tsx`

**Interfaces:**
- `admin.ts`:
  - `listReports(): Promise<AdminReport[]>` (rpc `admin_list_reports`; `AdminReport` has exactly that function's column names and types).
  - `resolveReport(id: string, action: 'dismiss' | 'unlist'): Promise<void>`.
  - `clearUnlist(deckId: string): Promise<void>`.
  - `listInvites(): Promise<{ code: string; max_uses: number; uses: number; disabled: boolean; created_at: string }[]>`.
  - `createInvite(code: string, maxUses: number): Promise<void>`. The code is uppercased and must match `^[A-Z0-9-]{4,32}$`.
  - `setInviteDisabled(code: string, disabled: boolean): Promise<void>`.
- `AdminPage` (`/admin`) renders "Not found" unless `me.role === 'admin'` (the server enforces this anyway). It has two tabs, Reports and Invite codes.
- `<ReportsPanel>` shows open reports first: deck title (linking to the deck), @owner, @reporter, reason, note and date.
  - Open reports have "Dismiss" and "Unlist deck" buttons. Unlisting asks for confirmation with `confirm('Unlist "<title>"? It becomes private and the owner can't make it public again.')`.
  - Actioned reports whose deck is still unlisted have "Allow public again" (calls `clearUnlist`).
- `<InvitesPanel>` lists codes with uses ("3/10") and a Disable/Enable toggle, and has a create form with code and max uses (1–1000, default 10).

- [ ] **Step 1: Write failing tests** `ReportsPanel.test.tsx`, mocking `admin.ts` with one open report and one actioned, unlisted report:
  - The open report is listed first.
  - "Dismiss" calls `resolveReport(id, 'dismiss')` and the list reloads.
  - "Unlist deck" with `window.confirm` stubbed to true calls `resolveReport(id, 'unlist')`. Stubbed to false, nothing is called.
  - "Allow public again" appears only on the actioned report and calls `clearUnlist(deckId)`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Add to `README.md`: make the owner an admin with `update public.profiles set role = 'admin' where username = '<you>';` in the SQL editor.
- [ ] **Step 4:** `npm test` → PASS. Manually: make a local user admin, report a deck as another user, unlist it, check that the owner can't make it public, then allow it again.
- [ ] **Step 5:** Commit `feat: admin page for reports and invite codes`.

---

### Task 9: Whole-app verification

- [ ] **Step 1:** Run `npm test`, `npx supabase test db`, `npm run test:functions-db`, `npx tsc -p tsconfig.json`, `npm run build`. All pass. For Vitest, check both the `Test Files` and `Tests` lines.
- [ ] **Step 2:** In the browser at 375×812, 820×1180 and 1180×820, walk through: publish an upload deck (warning shown) → share link → open it as a second user while logged out (login, then back to the deck) → study → import → report → admin unlists → the link now shows "This deck isn't available." to the second user. Check Explore and both profiles at each size. Run the Plan 1 overflow and tap-target script on `/explore`, `/u/:username`, `/admin` and a visitor's `/decks/:id`.
- [ ] **Step 3:** Commit any fixes `fix: plan 2 verification pass`.
