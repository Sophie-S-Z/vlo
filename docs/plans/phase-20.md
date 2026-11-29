# Phase 20: Faster to start, easier to come back to

> **Status:** written on 2026-11-29 from four briefs of the product owner (UX and behavior, visual design,
> motion, engineering and speed). Shown to the product owner before the work. Built on 2026-11-29 in one
> pull request. Section 4 gives the changes from this plan and the numbers after.

**Goal:** A writer opens Vlo and is back in their words in one tap. Each screen has one clear main action.
Every movement uses one set of motion tokens, and the first screen loads fast on a slow phone.

**Why:** Vlo has most of the tools that writers ask for (Phases 0 to 19). The audit below found a small
number of gaps on the paths that writers use most. This plan closes those gaps. It does not redo the
library shelf, the editor menus of Phase 19 or the themes, because those already obey the briefs.

---

## 1. The job and the core flows

**The job:** "Help me get my book written, and keep every word safe."

**The 20% that gives 80% of the value:** open the last item and write, the autosave and the safety status,
and the export. Everything else (board, codex, AI, sprints, leaderboard) waits until the writer asks.

| Flow | Steps now | Steps after this plan |
| --- | --- | --- |
| First visit to typing | Sign-in screen, "Write without an account", 3 welcome steps, hold, type | No change. It is 5 actions, with Skip on each step (US15). |
| Return visit to typing | Library, find the book on the shelf, open it, find the item | Library, **Continue writing** (one tap to the last item, at the last caret) |
| New project | New project, scroll the dialog to find Create project, Create | New project, Create project (the button stays in view) |

**One primary action for each screen:**

| Screen | Primary action |
| --- | --- |
| Sign-in | Send me a code |
| Welcome | Next, then "Hold to open your first page" |
| Library with projects | **Continue writing** (new). New project becomes the second button. |
| Library with no projects | New project |
| New project dialog | Create project |
| Editor | The page itself (the caret is in the text). |
| 404 | Go to the Library |

**Where the complexity lives:** Vlo already picks the template, the title, the page look and the place of
the caret. This plan adds one more default: the Library offers the item that the writer touched last.

## 2. Audit (2026-11-29)

A script opened each core screen at 375 px and 1440 px in Paper and Ink. A second script measured a cold
load on a phone profile: 4x CPU slowdown and throttled 4G (150 ms round trip, 1.6 Mbps down).

### 2.1 Speed before the change

| Screen | LCP | CLS | INP |
| --- | --- | --- | --- |
| `/sign-in`, cold | **3,764 ms** | 0.002 | none |
| `/welcome`, cold | 2,556 ms | 0.005 | none |
| Library, from the service worker | 552 ms | 0 | none |
| Editor, from the service worker | 680 ms | **0.087** | none |
| New project, then typing in the editor | | **0.123** | 152 ms |

Causes:

- `/sign-in` loads about 45 extra files after its own code: `libraries.ts` imports `copyProject` from the
  backup module, and that pulls in JSZip, the private-names code and the script code. The sign-in screen
  needs none of it until a writer chooses "Bring its projects here".
- The editor's layout shift is the site footer. While the project screen loads, the page is short and the
  footer shows at the bottom of the window. Then the editor fills the page and the footer jumps out of
  view (0.0875 of the 0.123).

### 2.2 What already obeys the briefs (keep)

- Concept and brand: Ink (blue-black), Paper (stone white) and a Celadon accent, a wood shelf with book
  spines, 4% film grain only on the Library and the welcome. The spine on the shelf is the signature detail.
- Fonts: Familjen Grotesk (interface, on the brief's free list), Newsreader (headings and text, a soft
  serif that is not on the banned list, one variable file with an optical size axis) and IBM Plex Mono 400
  (keys and code only). All self-hosted. The banned fonts in the font menu (Inter, Fraunces, Playfair,
  Instrument Serif, JetBrains Mono) are the writer's own choices for their manuscript. They load only when
  a writer picks one, so they stay.
- Buttons press to 0.97 in 150 ms. Menus and popovers grow at 0.95 from their trigger and close at once
  (a WebKit fix, `src/ui/dropdown-menu.tsx`). 44 px controls. Safe areas, `100dvh`, one-time-code
  autofill, curly quotes, `text-wrap: balance`, link underline offset 0.2em.
- Honesty: streaks are off by default and have rest days, so no streak traps a writer. Vlo is free, so
  there is no price, plan or upsell. The leaderboard shows true counts and has an off switch.

### 2.3 Gaps

| # | Brief | Gap |
| --- | --- | --- |
| G1 | Speed | Sign-in LCP 3.8 s (target 2.5 s). |
| G2 | Speed | Editor CLS 0.087 to 0.123 (target 0.1) from the footer. No skeleton while a screen loads. |
| G3 | UX | A returning writer must find the book and the item again. "New project" is the main button for a writer who has projects (Zeigarnik, default effect). |
| G4 | UX | In the New project dialog, Create project is under the fold at 1440 x 900 and on a phone (Fitts). |
| G5 | Motion | Durations are hard-coded: 0.4 s, 0.5 s, 0.6 s and 0.7 s. Everyday motion must stay at 300 ms or less, from four tokens. |
| G6 | Motion | Each tooltip waits 450 ms. Only the first one must wait. |
| G7 | Motion | A theme change with no view transition fades each color for its own length. |
| G8 | Motion, forms | A wrong email or code shows a message but gives no shake. |
| G9 | Visual | Shadows and the dialog overlay use `rgb()`. Theme colors are hex. The brief asks for OKLCH tokens. |
| G10 | Visual | Counters do not all use tabular numbers. No radius scale, so inner corners do not follow the outer ones. |

## 3. Parts

### Part A: Speed (G1, G2)

1. `src/features/account/libraries.ts`: load `copyProject` with a dynamic import inside the function that
   copies projects. Test: the existing account tests pass. Measure `/sign-in` LCP again.
2. `src/app/AppShell.tsx`: `main` gets a minimum height of the window, so the footer is always below the
   fold and never jumps. Measure CLS again.
3. A skeleton for the project screen while its code loads: the title line, the tab row, the binder and
   five text lines, in the same places as the real screen. `aria-busy` stays on `main`.

**Done when:** `/sign-in` LCP is under 2.5 s, and CLS is under 0.1 on every measured screen.

### Part B: Continue writing (G3)

1. `src/features/editor/lastPlace.ts`: export `recentItemIds()`, newest first, from the places that Vlo
   already keeps. Unit test.
2. A `useContinue()` hook finds the newest item that still exists and is not in the trash, and its project.
3. The Library, when the writer has projects, shows **Continue writing** as the primary button with the
   item and the project name under it ("Scene 4 · The lighthouse"). New project becomes an outline button.
   It opens `/p/<project>?item=<item>`, so the caret goes to the last place.
4. With no recent item, the Library stays as it is now.

**Done when:** a browser test writes in an item, goes to the Library, and one click puts the caret back.

### Part C: New project dialog (G4)

The dialog's buttons sit in a footer that stays in view while the choices scroll. Browser test at 1440 x 900
and 375 x 812: Create project is in view with no scroll.

### Part D: Motion tokens (G5 to G8)

1. `tokens.css`: `--dur-micro` 120 ms, `--dur-small` 180 ms, `--dur-medium` 240 ms, `--dur-large` 300 ms,
   and `--dur-moment` 600 ms for the two rare moments (the zoom into the first page and the theme reveal).
   Easing: `--ease-out` (entrances), `--ease-in` (exits), `--ease-in-out` (moves). Exits are 20% shorter.
2. Replace each hard-coded duration in `src/styles` with a token. The view transition between screens goes
   from 500 ms to 300 ms. The word count roll and the goal fill go to 240 ms and 300 ms.
3. Tooltips: the first one waits 400 ms. While the pointer moves from tip to tip, the next ones show at once.
4. A theme change with no view transition turns off transitions for one frame.
5. A wrong email or code shakes the field (360 ms) as well as the message. Reduced motion and Calm mode keep
   the message only.
6. `interpolate-size: allow-keywords` on `:root`, so a `<details>` opens smoothly where the browser can.

### Part E: Visual tokens (G9, G10)

1. Theme colors in OKLCH. Each value converts exactly back to the spec's hex, and the contrast tests read
   OKLCH. Shadows, the overlay and the borders of cards use OKLCH with alpha.
2. A radius scale (`--radius-sm`, `--radius-card`, `--radius-lg`) and concentric inner corners in the
   dialog and the New project choices.
3. `tabular-nums` on every counter (word counts, timers, the leaderboard).

### Not in this plan, with the reason

| Brief item | Reason |
| --- | --- |
| Session replay (PostHog or similar) | Vlo promises that no analytics or tracking runs (AGENTS.md section 8, the privacy page). A replay tool would break that promise. Recommend no. |
| Native review prompt | Vlo is a web app with no store listing, so no native review API exists. Send feedback is in the footer and in Settings. |
| Store screenshots and pricing anchors | No store listing, and Vlo is free. The marketing site is in another repository. |
| A mascot | A brand decision for the owner. Ask first. |
| Redis, monitoring, tracing | No measurement shows a need. Vlo has one small Vercel function. |
| A command menu on every screen | Mod-K works in each project. The Library has few targets, so the gain is small. A later phase can add it. |
| Undo in place of the project delete dialog | A deleted project is gone. An undo needs a trash for projects first, which is a data change. |
| The editor toolbars | Phase 19 set them with the owner, and the Simple tool level hides most tools for a new writer. |

## 4. Result (2026-11-29)

Speed on the same phone profile, before and after:

| Screen | LCP | CLS | INP |
| --- | --- | --- | --- |
| `/sign-in`, cold | 3,764 ms to **2,424 ms** | 0.002 to 0.004 | none |
| `/welcome`, cold | 2,556 ms to 2,440 ms | 0.005 to 0.005 | none |
| Library, from the service worker | 552 ms to 628 ms | 0 to 0 | none |
| Editor, from the service worker | 680 ms to 728 ms | 0.087 to **0.054** | none |
| New project, then typing in the editor | | 0.123 to **0.050** | 152 ms to 128 ms |

`performance.spec.ts` gives the cold Library LCP: 2,196 and 2,332 ms on `main`, 2,480 and 2,332 ms after.
The initial JavaScript is 241 KB gzip (was 233 KB, budget 250 KB).

Changes from the plan:

- Part A: the sign-in screen moved into the main bundle (ADR 0018). The trimmed imports alone gave 2.9 s.
  A lazy Library made the cold Library paint 2.7 s, over its budget, so the Library stays in the main bundle.
- Part A: no skeleton for the project screen. Its data comes from IndexedDB in about 100 ms
  (`performance.spec.ts`), so a skeleton would only flash. The footer no longer jumps.
- Part D: the shake takes `--dur-large` (300 ms), not 360 ms, so it uses a token. A field with an error
  shows the accent border, as every field of Vlo does. Vlo has no red.
- Part E: the theme colors stay in hex (ADR 0018). The shadows use OKLCH. No radius scale: the nested
  corners (the Library toggle, the dialogs, the choice cards) have no tight padding, so the rule changes
  nothing. Counters already used tabular numbers in 56 files.

Screenshots: `ux-pass/before` and `ux-pass/after` in the project files, at 375 px and 1440 px, in Paper and
Ink.
