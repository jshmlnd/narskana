# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Filipino nursing reviewees preparing for the Philippine Nurse Licensure Examination (PNLE). The first user is the owner's girlfriend; her review-center classmates follow. They study on an iPad or phone, mostly from the recall-exam PDFs their review center sends (100 multiple-choice questions, grouped under "Situation" paragraphs, no answer key), in short daily sessions between review classes. Answers are often revealed later in the review center's online sessions.

## Product Purpose

NarsKaNa turns a review-center PDF into a study deck: the AI extracts every question word for word and suggests an answer, the student studies right away (Flashcards with spaced repetition, Quiz), and confirms or corrects each answer when the review center reveals it. Success is a reviewee who studies every day from her own material and never memorizes an unverified guess without knowing it.

## Positioning

Built around the review-center recall exam as it actually arrives: verbatim extraction with situations kept, AI-suggested answers that stay visibly "Unverified" until she confirms them, and a fast check-answers pass for the online session. Generic flashcard apps start from blank cards; NarsKaNa starts from her reviewer.

## Operating Context

- Upload a PDF (also Word/PowerPoint) → AI draft deck → review → study.
- Daily study: Due today, Flashcards (tap a choice or flip, rate Again/Hard/Good/Easy), Quiz (All/Due/Missed/Unverified).
- Check-answers pass, often live during the review center's online session.
- Deck-scoped AI tutor; export to Word, PDF, PowerPoint.
- Social: profiles, public/private decks, share links, import, likes, reports; invite-only sign-up; admin page for reports and invite codes.
- Works offline for decks opened once; installable to the home screen; it is a website, not an app-store app.

## Capabilities and Constraints

- Free plan: 5 AI deck generations and 10 tutor messages per day (Manila time). Paid plan (₱98) is planned, not built.
- Stack: React + Vite SPA, Supabase (Postgres RLS, Edge Functions), Groq models.
- Mobile-first: phones and iPads/tablets are primary; desktop secondary. Tap targets at least 44px.
- Terminology: deck, card, situation, Unverified / Confirmed, Due today, check answers.

## Brand Commitments

- Name: NarsKaNa.
- Accent color #ec4899 is binding.
- Previously used near-black background #120f17, React Bits components and a bottom Dock are no longer binding (owner decision, 2026-12-07).

## Evidence on Hand

- Real reviewer: Toprank Review Academy "Recall 3 – Nursing Practice I" (Community Health Nursing) PDF, used for development only; review-center material is copyrighted and must not be shown publicly as product content.
- No testimonials, user counts, press or pass-rate claims exist; none may be invented.

## Product Principles

1. Her reviewer first: the app adapts to the material she already has.
2. Never hide uncertainty: AI-suggested answers always look different from confirmed ones.
3. Daily and quick: a useful session fits between classes on a tablet.
4. Calm under pressure: board-exam review is stressful; the interface lowers load, never adds it.

## Accessibility & Inclusion

Honor reduced-motion settings; every animated number and heading has a plain-text equivalent for screen readers; tap targets at least 44px.
