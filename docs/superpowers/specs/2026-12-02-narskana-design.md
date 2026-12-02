# NarsKaNa — Design (v1)

Date: 2026-12-02
Status: draft, awaiting approval

## 1. Intent and why

NarsKaNa is a flashcard and quiz study tool for Filipino nursing students reviewing for the Philippine Nurse Licensure Examination (PNLE).

It exists for two reasons, in this order:
1. **A real first user:** the owner's girlfriend, a nursing reviewee. She studies only from the PDF "recall exams" her review center sends (example: *Toprank Review Academy — Recall 3, Nursing Practice I*, 100 multiple-choice questions, no answer key). The review center sometimes goes through the answers in online sessions, days later.
2. **A business:** later, paying users on a ₱98 plan. Payments and paid-only features are **not** in v1, but v1 must not block them.

The core loop v1 must nail: **upload her reviewer PDF → AI extracts every question and suggests the answer → she studies right away → she confirms or corrects answers when the review center reveals them → spaced repetition keeps her reviewing.**

## 2. Goals, non-goals, anti-goals

### Goals (v1)
- Login is required for everything (no anonymous browsing, including public decks and share links).
- **Invite-only sign-up in v1** (owner's decision): her and some classmates. Open sign-up waits until launch (see 5.12).
- Upload PDF (primary), DOCX, PPTX → AI-generated deck with a review step.
- Manual deck and card creation and editing.
- Study a deck as **Flashcards** or **Quiz**.
- Spaced repetition review.
- Public/Private decks; view other users' profiles and their public decks.
- Share deck links (view and import a copy).
- Deck-scoped AI tutor chat.
- Import and export decks (DOCX, PDF, PPTX).
- Cross-device sync.
- Free-plan daily limits enforced: 5 AI deck generations, 10 AI tutor messages.
- Mobile-first: phones and **iPads/tablets** are primary; desktop secondary. Installable to the home screen (PWA). Studying works offline.

### Non-goals (later, not v1)
- Payments and the Paid plan (₱98): unlimited AI, stats dashboard and streaks, deck folders, co-editing, live quiz sessions with leaderboards, image upload on cards.
- Native App Store app.
- Open sign-up and a server-side AI job queue.
- Rich link previews for shared deck links and SEO for public decks.
- Handwriting recognition.

### Anti-goals (failure even if it "works")
- An AI-guessed answer that looks the same as a confirmed one. She must never unknowingly memorize a wrong guess.
- An AI tutor that drifts into general chat or topics unrelated to the open deck.
- Janky or slow on an iPad (heavy animations, tiny tap targets, layouts built for desktop).
- A Private deck visible to anyone but its owner.
- Groq API key exposed to the browser, or daily limits bypassable from the client.

## 3. Constraints
- **Backend:** Supabase (Auth, Postgres with Row Level Security, Storage, Edge Functions).
- **AI:** GroqCloud (free tier at first). The free tier's rate limits (requests and tokens per minute and per day) apply to the **whole account**, not per user, so all AI calls must be chunked, retried on 429 with backoff, and kept small.
- **UI:** React, using React Bits components. Background `#120f17`, accent `#ec4899`.
- **Language:** English UI (the source material is English with some Filipino terms).
- **Time zone for daily limits:** Asia/Manila (limits reset at local midnight).

## 4. Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| **A** | React SPA (Vite) as an installable PWA + Supabase + Groq via Supabase Edge Functions | Simplest, one static deploy, works offline, fits React Bits. Shared links show a generic preview. | **Chosen** |
| B | Next.js + Supabase | Nice link previews and SEO, but more moving parts and harder offline support. Pays for search visibility before there are users. | Rejected for v1 |
| C | Native wrapper (Capacitor) in the App Store | Store presence, but Apple takes 15–30% of in-app subscriptions (painful at ₱98) and every update goes through review. | Revisit after paying users |

The owner picked **A**.

## 5. Decided design

### 5.1 Platform and layout
- React + Vite + TypeScript SPA, installable PWA (service worker, manifest, home-screen icon).
- **Mobile-first.** Breakpoints: phone (single column, bottom tab bar); tablet portrait (single column, larger cards); **tablet landscape/desktop (two-pane: deck/card list left, study or edit pane right)**.
- Touch: minimum 44px tap targets; swipe gestures in Flashcards (flip by tap; swipe or buttons to rate).
- Dark theme only in v1: background `#120f17`, accent `#ec4899`.
- React Bits for highlight moments (landing/login, deck completion, empty states). Avoid heavy animated backgrounds during study. Respect `prefers-reduced-motion`. Every chosen component must stay smooth on an iPad.

### 5.2 Accounts and profiles
- Supabase Auth. Login gates every route.
- Sign-up requires a valid **invite code**, checked server-side (a code table; each code has a max-uses count). Admins create codes from the admin page (5.12).
- A user has a `role`: `user` or `admin` (the owner).
- Profile: unique username, display name, avatar (Storage), short bio, `plan` (`free` for everyone in v1; `paid` reserved).
- Profile page lists the user's **public** decks. Private decks never show to others.

### 5.3 Decks and cards
- Deck: title, description, subject/tag (e.g. "NP1 – Community Health Nursing"), visibility (`public` | `private`, default **private**), owner, source filename, created/updated.
- **Situations:** a deck can have situation blocks (the "Situation 3: Nurse Desiree…" paragraphs). A card may link to one. In study views the situation shows collapsed above the question, tap to expand.
- **Card types:**
  - `mcq`: stem, 2–6 choices (the source has items with 3 choices), correct choice index, rationale, optional situation, source question number (matches the PDF numbering).
  - `basic`: front, back (for notes-style material and manual cards).
- **Answer status** on every card: `suggested` (AI-picked, not verified) or `confirmed` (user-verified). Manually created cards start `confirmed`. Unconfirmed answers always carry a visible "unverified" marker in study, quiz results and the tutor.
- **Answer and status live on the card and only the deck owner can change them** (builder's call, recorded here). Anyone else who wants to confirm or correct answers imports a copy first (5.7); the copy is then theirs to confirm.
- Changing a card's correct answer: the card becomes `confirmed`, the rationale is rewritten for the new answer (see 5.5; user can edit it), and the editor's own spaced-repetition state for that card is reset. Other people studying the public deck in place just see the new answer next time; their schedules are not touched and they get no notification in v1.
- Public deck cards show the owner's confirmation count, e.g. "82/100 confirmed".

### 5.4 AI deck generation (the core flow)
1. User uploads a file (PDF primary; DOCX, PPTX supported). The file is parsed **on the device**:
   - PDF: pdf.js text extraction per page. A page with no text layer gets OCR with Tesseract.js in the browser. The example reviewer is a two-column text PDF, so expect interleaved columns and let the AI repair the reading order.
   - DOCX: text extraction (e.g. mammoth). PPTX: slide text from the slide XML.
2. Optional page-range selection (useful for long handouts; not required for a 6-page recall exam).
3. The extracted text goes to a Supabase Edge Function in chunks (by page groups or question ranges, sized to stay under Groq limits). Per chunk, Groq returns strict JSON.
4. **Mode detection.** If the material is already multiple-choice questions, the AI **extracts** them word for word (stem, choices, situation, question number) and **suggests** the correct choice plus a one-line rationale. If it's notes, the AI **writes** cards (mcq and/or basic) from the content. All AI answers start as `suggested`.
5. **Review screen** (before saving): list of draft cards in source order. Per card: accept, correct the answer (tap a letter), edit any text, or delete. "Accept all" is available. Then the deck is saved.
6. One upload = **one** deck generation against the daily limit, however many chunks it takes. Partial failures (one chunk errors) are retried, then shown as "pages X–Y failed, retry".

### 5.5 Check-answers pass
A dedicated fast mode for when the review center reveals answers (often live during an online session):
- Cards are listed in source question order with the original question numbers.
- One tap on the correct letter sets it and confirms. One tap on "✓" confirms the AI's pick. Then it auto-advances.
- Usable one-handed on a phone and comfortable on an iPad.
- Progress shows "N/100 confirmed". The pass can be left and resumed.
- **Rationale rewrites are deferred** (builder's call, recorded here) so taps stay instant: corrected cards are marked "rationale updating" and rewritten in one batched Edge Function call when the pass is closed (or after a short idle). The function only rewrites cards the caller owns whose answer actually changed since the last rationale, and has its own server-side cap (e.g. 200 rewrites/user/day) so it is not an unmetered AI path. It does not count against the 5/10 limits. If the rewrite fails, the old rationale stays, flagged "may not match the answer", with a retry button.

### 5.6 Study modes
- **Flashcards:** front = situation (collapsed) + stem + choices (mcq) or front text (basic). Back = correct answer + rationale (+ "unverified" marker if suggested). Rate Again / Hard / Good / Easy, which feeds spaced repetition.
- **Quiz:** pick-an-answer run over the deck (or a subset: all, due, missed, unconfirmed). Shows the score at the end with a review of misses. Basic cards in a quiz are self-graded ("I got it / I missed it"). Quiz answers also update spaced repetition (correct ≈ Good, wrong ≈ Again).
- **Spaced repetition:** FSRS via the `ts-fsrs` library. State is per user per card, so two users studying the same public deck each have their own schedule. A "Due today" entry point on the home screen.

### 5.7 Sharing, public decks and import/export
- Share link = the deck URL. Viewers must log in. A public deck can be viewed and **imported** (copied into the viewer's library as their own private deck; answer statuses are copied as-is). A private deck's link shows "not available" to everyone but the owner.
- Imported copies are independent; v1 has no sync back to the original.
- **Copyrighted source material** (owner's decision): each deck records its `source` (`upload`, `manual`, `import`). All decks default to Private. Switching a deck made from an upload (or an import of one) to Public first shows a warning: "This deck may contain your review center's copyrighted material. Only make it public if you have the right to share it." The user must tick to confirm.
- **Report deck:** any user viewing a public deck can report it (reason + optional note). Reports go to the admin page (5.12).
- **Export** a deck to DOCX, PDF and PPTX (question, choices, answer, rationale). **Import** DOCX/PDF/PPTX goes through the same AI generation flow (5.4) and counts against the daily limit.

### 5.8 AI tutor
- A chat panel opened from inside a deck (and from a specific card). Conversations are stored per user per deck.
- System prompt: the tutor only discusses this deck's cards and the nursing concepts needed to understand them. Off-topic requests get a short refusal that points back to the deck.
- Context sent: deck title, the current card (with situation, choices, answer, status), and relevant other cards from the deck, kept under Groq token limits.
- When discussing a `suggested` card, the tutor states that the answer is unverified.
- 10 messages per user per day (Manila time) on Free, counted server-side.

### 5.9 Limits and plans
- A `usage` record per user per day counts deck generations and tutor messages. It's checked and incremented **inside the Edge Function** before calling Groq, never in the client.
- Limits are read from the user's plan (`free`: 5 / 10; `paid`: unlimited), so turning on Paid later is a data change, not a rewrite.
- The UI shows the remaining count ("3 of 5 generations left today").

### 5.10 Sync and offline
- Supabase is the source of truth, and all edits sync across devices.
- Offline: decks the user has opened are cached on the device (IndexedDB). Flashcards and Quiz work offline. Review results are queued and uploaded when back online. Editing, generation, tutor and browsing need a connection.
- Conflicts: review logs are append-only (no conflict). Card edits are online-only, last write wins.

### 5.11 Security
- RLS on every table: owners have full access to their decks/cards; others can read only `public` decks' contents and public profile fields; review state, tutor chats and usage are private to their user.
- The Groq key lives only in Edge Function secrets.
- Uploaded documents are not stored server-side in v1 (parsed on the device; only the extracted text is sent to the Edge Function).

### 5.12 Admin (owner only)
- A minimal admin page, visible only to `role = admin`: create/disable invite codes; list deck reports; **unlist** a deck (forces it Private, owner keeps it and sees "unlisted by admin", can't make it Public again without admin) and dismiss reports.
- AI calls run from the device one chunk at a time with retry/backoff on rate-limit errors; there is **no server-side job queue in v1**. Adding a queue and moving to a paid Groq tier are prerequisites for opening sign-up.

## 6. Left to the builder
- Exact Groq model IDs (a strong Llama-class model for extraction and answers; a fast small one is fine for the tutor), kept as config.
- Chunk sizes, retry/backoff values, and JSON schemas for AI output.
- Database schema details, indexes, and migration layout.
- Styling system (e.g. Tailwind) and which React Bits components to use where, within 5.1.
- Exact layout of the DOCX/PDF/PPTX exports.
- How "relevant other cards" are picked for tutor context.
- Login methods (email + Google is the suggested default).
- Hosting for the static site (any static host; e.g. Vercel, Netlify, Cloudflare Pages).
