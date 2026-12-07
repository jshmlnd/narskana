---
version: 1
slug: "src-app-appshell-tsx"
primary_target: "src/app/AppShell.tsx"
related_targets: ["src/features","src/components","src/styles.css","tailwind.config.ts"]
---

# Surface brief: NarsKaNa app (all screens)

Scope: the whole signed-in app plus login and sign-up. Visitor mode: Operate.
Audience and job: a Filipino PNLE reviewee on an iPad or phone, studying her review-center recall decks in short daily sessions; confirming AI-suggested answers when the review center reveals them.
Constraints: accent #ec4899 binding (PRODUCT.md); tap targets 44px; reduced motion honored; text on pink must be dark ink (white on #ec4899 fails AA).
Memorable moment: the highlighter swipe drawn across the answer she picks.

## Direction contract

THESIS: The app is her reviewer, already marked up. It refuses the category default of dark glassy cards and dashboards; the interface is a handout page she has worked over with highlighters.

OWN-WORLD: Photocopy paper ground (#f1f0ec) with white handout sheets, toner ink (#1c1b1f), hairline and dashed rules. Three highlighter inks with fixed jobs: pink #ec4899 = what she is working on / her picks / primary action; yellow #fde047 = AI guess not yet checked (Unverified); green #4ade80 = confirmed or correct. Red pen (#b91c1c) strikes a wrong pick. Courier Prime for marks, labels, numbers and the wordmark; Atkinson Hyperlegible for questions and body. Square-ish sheets (4px), 2px ink borders on buttons.

STORY: She opens to Due today as a handout page, sees which deck is swiped pink and how many answers are still yellow, studies, and watches her yellows turn green.

FIRST VIEWPORT: Header with Courier wordmark left and "p. 1 · date" right over a dashed rule. Heading "Due today: N cards" with "today" swiped pink. Courier note "yellow = AI's guess, not yet checked". Numbered list of due decks: the next deck bold and swiped pink with a yellow "N unverified" swipe; others greyed. Primary action "Start <deck> →" as an inked outline button. Bottom nav with dashed rule, Courier labels, current page swiped pink.

FORM: IMPECCABLE'S PICK (my grounded candidate #1 of 7, "The Highlighted Reviewer"), seed:1a8d3893b93a581c. Signature interaction: a highlighter swipe that draws left-to-right across text (picked choice pink, correct answer green, Unverified yellow, page-title keyword pink); a wrong pick gets a red pen strike. Motion grammar: swipes draw in 280ms ease-out once on reveal; nothing else animates for show; reduced motion shows swipes fully drawn.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
