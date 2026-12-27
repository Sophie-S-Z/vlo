# Design: the writing buddy and the Vlo browser extension

- Date: 2026-12-26
- Status: approved by the owner on 2026-12-27, with three changes (section 7, items 6 to 8)
- Phase: 22 (pull request #106 uses the number 21)

## 1. Intent

The owner wants a small pixel writer who types when the writer types. The buddy is a body double: the
writer sees a friend at work, and so the writer works too. The buddy lives in a window that stays on top
of the other windows. A Vlo browser extension counts the writer's words on any site, Google Docs too, so
the buddy types along there as well. The aim is that writers write more, stay accountable and grow their
ideas.

The idea comes from a game that the owner liked ("Little Writer Desktop Companion"). We take only the
mechanics: a companion who writes when you type, a loop of work and reward, and short and long goals. We
draw our own character, with its own name, art, text and items. We copy no name, art, text or level of
that game.

## 2. Goals

- A choice of six pixel buddies that the writer names. The buddy types when the writer types, in Vlo
  and on the writer's writing pages, and sleeps when the writer stops.
- A buddy window that stays on top of other windows in Chrome, Edge, Brave and Arc. Compact and expanded
  sizes, zoom in and zoom out.
- The most important Vlo features in that window: today's goal and streak, a quick note to the Inbox, a
  sprint timer, idea prompts with an AI brainstorm, and dictation.
- Words typed on other sites count toward the goal and the streak of one Vlo project.
- The same buddy in a corner of the Vlo editor.
- Later (Part 2): a full game loop with coins, outfits, places, skills, mail and a goals list.

## 3. Non-goals

- Counting keys in desktop apps (Word, Pages, Notes). Only a native app can do that. A browser
  extension sees only browser tabs.
- A Firefox extension. Firefox supports the always-on-top window from version 151, so it can come
  later at a small cost.
- Sync of the buddy's game between devices. The game stays on the device in this phase.
- Sound. The `sound` feature can add typing sounds later.

## 4. Anti-goals

These make the work a failure, even if it works:

- The extension reads, keeps or sends the writer's text. It counts keys only.
- The buddy shames the writer. No sad faces after a missed day, no lost coins, no lost items.
- The buddy interrupts. No mail, pop-up or sound during a sprint or while the writer types.
- Words from other sites raise the leaderboard or the owner's counts. Those are Vlo words only.
- Words from pages that are not creative writing or essays count (an email, a chat, a search).
- Vlo sends a new kind of data over the network. The extension makes no network request.

## 5. Constraints

- The always-on-top window is the Document Picture-in-Picture API. Chrome 116 and later support it, and so
  do Edge, Brave and Arc. Safari on the Mac does not (August 2026). A browser shows one such window at a
  time. The window closes when its opener tab closes or loads a new page.
- The window opens only after a click in its opener tab. A click on the extension's toolbar button does
  not count, so the writer clicks "Pop out" once on the Vlo buddy page.
- Vlo's rules (AGENTS.md section 8) apply: only `src/lib/net.ts` makes requests, Pen mode loads no AI
  code, WCAG AA, initial JavaScript under 250 KB gzip, a new Dexie version for a change to stored data,
  a raised `BACKUP_VERSION` for a change to the backup, and a privacy page entry for a new purpose.
- No new package. The extension builds with the Vite that Vlo has, and a short hand-written `chrome.d.ts`
  types the few extension APIs that it uses.
- Pull request #106 changes `src/app/routes.tsx` and `src/features/policy/privacy.ts`. The code of this
  phase starts after #106 merges, or rebases on it.

## 6. Approaches

| Way        | What it is                                           | Gain                                                                               | Cost                                                                                                                                                    |
| ---------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A (chosen) | Vlo runs the buddy. The extension counts and relays. | One copy of each feature and one store of data. The buddy works with no extension. | A Vlo tab stays open. The window needs an open tab in every way.                                                                                        |
| B          | A full extension with its own copy of the features.  | Safari needs no Vlo tab.                                                           | Each feature twice, two stores of data that can disagree. Much more code to maintain.                                                                   |
| C          | The extension shows Vlo inside a frame.              | Little code.                                                                       | Vlo blocks frames from other sites (`frame-ancestors 'self'`). Chrome can split the frame's storage from the Vlo tab, so the writer can see empty data. |

The owner's coordinator chose A on 2026-12-26. The owner can change the way at this review.

## 7. The owner's answers (2026-12-26)

1. Features in the window: the quick note, today's goal and streak, the sprint timer, idea prompts with
   the AI brainstorm, and dictation.
2. Browsers: the Chrome family and Safari.
3. Game: the full loop, with the light buddy built first.
4. Words from the extension count toward Vlo's goal and streak.
5. The buddy also sits in the Vlo editor.

The owner approved the design on 2026-12-27 and made three changes:

6. Words from other sites count only when they are creative writing or essay writing. Words in Vlo
   count as before.
7. Vlo does not name the buddy. At the first meeting, the writer names it.
8. The writer picks one of 3 to 5 buddies, each with its own colors and features. On 2026-12-27 the
   owner added an author as a sixth buddy and approved the plan.

## 8. Design

### 8.1 The buddy

- Six original pixel buddies. Each sits at a desk and writes. Each has its own colors, features and
  writing tool:
  - The poet: round glasses, a beret, a rust scarf and a typewriter.
  - The student: long hair, headphones, a green sweater and a laptop.
  - The diarist: curly hair, a yellow raincoat, a notebook and a pen.
  - The cat: a grey cat in a striped sweater, at a small typewriter.
  - The robot: a small teal robot with one antenna, at a keyboard.
  - The author: grey hair in a bun, a plum cardigan, a fountain pen and a stack of pages (the owner's
    addition of 2026-12-27).
- The four people each come in four skin tones, by a palette swap (builder's call, marked for the
  owner). The cat and the robot have one palette each.
- Vlo gives no buddy a name. The writer names the buddy at the first meeting (8.2a), and can change the
  buddy and the name later in the buddy's settings.
- 32 by 32 pixels, drawn in code from palette strings onto a canvas, and scaled with
  `image-rendering: pixelated`. No image files, no text inside the art.
- States and frames:
  - Idle: 2 frames (a blink).
  - Typing: 4 frames. Each word moves the animation on, so fast typing makes a fast buddy.
  - Sleeping: after 60 seconds with no typing anywhere, 2 frames with a "Z" that rises.
  - Cheer: 2 frames, when the writer meets the day's goal or ends a sprint.
- After 10 minutes of sleep, the buddy shows one bubble: "Shall we write one line?" One bubble for each
  sleep, never a notification.
- Reduced motion and Calm mode show one still frame for each state. The counts still move.

### 8.2a The first meeting

- The first time that the writer opens the buddy (the `/buddy` page, the extension's "Open the buddy" or
  the editor's corner), Vlo shows "Meet your writing buddy" before anything else.
- Step 1: the six buddies in a row, each animated (a still frame with reduced motion) and with a label
  ("The poet, with a beret and a typewriter"). Arrow keys move between them. For a person, four skin tone
  buttons show under the row.
- Step 2: "What is your buddy's name?" A text field with no name in it, 1 to 24 characters. "Done" stays
  off until the field has a name. Vlo never suggests a name.
- "Not now" closes the meeting. The buddy does not show until the meeting ends, and the editor's corner
  shows a small "Meet your buddy" button in its place.
- The choice and the name stay in `localStorage` (`vlo:buddy`), with the other buddy settings. In Part 2
  they move into the `buddy` table (8.7).

### 8.2 The buddy page and the always-on-top window

- A new lazy route, `/buddy`, outside the app shell (builder's call, 2026-12-27), so the same page is also the
  small window of Safari. It shows the buddy panel and a "Pop out" button.
- In Chrome, Edge, Brave and Arc, "Pop out" opens the Document Picture-in-Picture window. Vlo renders the
  panel into that window with a React portal and copies the style sheets into it. The `/buddy` tab shows
  "The buddy is in its own window" and a "Bring it back" button.
- In Safari, "Pop out" opens `/buddy?window=1` as a small normal window (`window.open` with `popup`). It
  does not stay on top. The page says so in one line.
- Window controls, each a button with a label and a key:
  - Compact (about 240 by 200): the buddy, today's count and the goal ring only.
  - Expanded (about 380 by 560): all the panels of 8.3.
  - Zoom out, zoom in and reset, from 75% to 200% in steps of 25%. The keys are Mod and minus, Mod and
    plus, and Mod and 0. Zoom scales the whole panel, the art too.
  - Back to Vlo: left out (builder's call, 2026-12-27). The browser's own window has a "Back to tab" button,
    and a page cannot always focus another tab, so a button of Vlo's own could fail.
- The window uses the size buttons with `resizeTo`, which the browser permits after a click. The browser
  limits the largest size.
- The buddy page remembers the size, the zoom and the open panel in `localStorage` (`vlo:buddy`).
- The buddy's "home project" is the Vlo project that gets the notes, the sprints and the words from other
  sites. The writer picks it in the panel. The default is the project that the writer last wrote in
  (`vlo:places`).

### 8.3 The panels of the expanded window

- Today: words today and the goal ring of the home project, and its streak. The count adds the words from
  other sites (8.5). When the home project has goals off (`streaksEnabled` false, the default), the panel
  shows the words today with no ring, and a "Turn on goals" button. The button turns on the project's own
  goals with `setGoals`, so the buddy keeps no goal of its own.
- Note: a text box and "Save to Inbox", with `captureNote` (`src/features/capture/capture.ts`).
- Sprint: 10, 15, 25 or 45 minutes, and an optional word target. The sprint counts the words in Vlo and on
  other sites. It records a session in the home project (`src/features/focus/sessions.ts`). The buddy
  cheers at the end. Rooms with friends stay in the editor.
- Ideas:
  - A prompt card from a new list of about 60 writing prompts in Vlo's own words, in three groups (novel,
    memoir, poetry). "Next prompt" and "Use this" (puts the prompt in the note box).
  - "Flesh it out": the Brainstorm action of the co-writer (`cowriterRequest('brainstorm', …)` in
    `src/features/ai/cowriter.ts`) on the note box text, for the home project. It obeys the project's AI
    mode. In Pen or Reader mode the button stays off and says why, with a link to the mode dialog. The
    buddy never changes the mode.
- Dictation: "Record", then the speech-to-text of Vlo's Record dialog (`src/features/voice`), with the same
  engine settings and the same mode rules. The text goes into the note box. "Copy" puts it on the
  clipboard, so the writer can paste it into Google Docs or any page.

### 8.4 Accessibility

- Every control has a label, a visible focus ring and a key. Tab order follows the screen.
- Hit targets are at least 44 by 44 CSS pixels at 100% zoom.
- The buddy window uses Vlo's themes, the contrast theme too. Text never sits on the art.
- The art has one label that names the state (for a buddy named Juniper: "Juniper is typing", "Juniper is asleep").
- A polite live region speaks at 25%, 50%, 75% and 100% of the goal, at the end of a sprint and at the end
  of a buddy book. It never speaks for each word.
- "Hide the buddy" keeps the counts and the panels and removes the art.
- The axe tests cover the buddy page and the window.

### 8.5 The extension

- One code base in `extension/` for Chrome and Safari, Manifest V3. `npm run extension` builds it into
  `dist-extension/` and a zip for the store.
- Files:
  - `counter.ts`, a content script in every frame of every page (`all_frames`, `match_about_blank`), so it
    also runs in the Google Docs typing frame.
  - `background.ts`, the service worker. It adds up the counts and relays them.
  - `bridge.ts`, a content script on Vlo's own pages only (production, previews and `localhost`).
  - `popup.html` and `popup.ts`, the toolbar button's panel.
- The word rule in `counter.ts`: a word ends when a space, Enter, Tab or punctuation key follows at least
  one letter or digit key since the last end. Only keys in an editable target count: an input, a text
  area, a `contenteditable` element or the Google Docs typing frame. Password fields, keys with Ctrl,
  Cmd or Alt, and repeated keys (`event.repeat`) never count. Backspace does not take words away. The
  script never reads a key's character into storage, only "letter", "end" or "other".
- `counter.ts` does not run on Vlo's own pages. Vlo counts its own words already.
- Writing pages (the owner's change 6): the extension counts only on a page that the writer marks as
  writing. Every other page counts nothing, and its buddy does not type.
  - The popup asks "Is this page creative writing or an essay?", with "Creative writing", "Essay" and
    "Neither" buttons. A mark keys on the page's address with no query and no hash. On Google Docs the key
    ends at the document's id (`docs.google.com/document/d/<id>`), so each document gets its own mark.
  - The marks stay in `chrome.storage.local`, on the device. The popup lists them, and the writer can
    remove each one. "Pause counting" stops all counting.
  - On a page with no mark, `counter.ts` adds no key listener. It only asks the background for the
    page's mark when the page loads. The background finds the mark from the tab's address
    (`sender.tab.url`), so a frame inside the page, such as the Google Docs typing frame, uses the page's
    mark.
  - The extension never reads the text of a page to guess what it is. Only the writer decides.
- Every 2 seconds, `counter.ts` sends `{ words, keys, at }` to `background.ts`. The keys make the buddy
  type. The words go to the count.
- `background.ts` sends each batch to the one Vlo tab that hosts the buddy. `bridge.ts` passes it to the
  page with `window.postMessage`. The page takes a message only when its origin is the page's own origin
  and its shape is right. With no buddy tab, the background keeps the words for each day in
  `chrome.storage.local` and sends them when a buddy tab opens.
- The buddy tab writes the words to the home project as `elsewhereByDay`, a new record beside
  `wordsByDay` in the project settings. A day takes at most 25,000 words from other sites.
- Which counts add `elsewhereByDay` (builder's call, marked for the owner):
  - Yes: the words-a-day goal (`goalWordsPerDay`), the streak that it makes, and the monthly challenge.
  - No: a deadline's daily target and a goal to cut. Both come from the manuscript total, and words in
    Google Docs do not change that total. While one of them runs, the Today panel shows the Vlo goal as
    before and the words from other sites on a line of their own.
  - No: the daily count, the leaderboard and the owner page. They read `wordsByDay` only.
- The record needs the same care as `wordsByDay`: the backup check (`src/features/backup/file.ts`) and the
  sync merge (`src/features/sync/merge.ts`). `BACKUP_VERSION` stays at 17 (builder's call, 2026-12-27): the
  record is optional, so an older Vlo still opens a new backup and leaves the record out.
- The popup shows today's words from writing pages, the mark of the current page, "Open the buddy" (it
  opens or focuses the `/buddy` tab), the list of writing pages and "Pause counting".
- Permissions: `storage`, and the content scripts on `<all_urls>`. Chrome warns that the extension can
  "read and change all your data on all websites". The popup and the store text say what the extension
  does and does not do.
- The extension makes no network request and holds no remote code.
- Safari means Safari on the Mac in this phase (builder's call, marked for the owner). The converter can
  also make an iPhone and iPad build. That needs more test devices and App Store steps, so it can come
  later.
- Safari: Sophie converts the build on her MacBook Air (M5) with `xcrun safari-web-extension-packager` (its old name was `safari-web-extension-converter`),
  in the newest Xcode from the Mac App Store. `docs/extension-setup.md` gives each step, the Develop menu
  option for an unsigned test build, and what the App Store needs (an Apple Developer Program account).

### 8.6 The buddy in the editor

- A small buddy (64 by 64 CSS pixels) in a bottom corner of the editor. It types when the writer types in
  Vlo. A click opens `/buddy`.
- On by default (builder's call, marked for the owner). "Show the buddy" in the editor's Focus menu turns it off. Calm mode and Pen mode keep it
  (it sends nothing and loads no AI code).
- Other Vlo tabs send "typing" over a `BroadcastChannel` (`vlo:buddy`) to the buddy tab, so the window
  types along with the Vlo editor too. That channel carries no words and no text.

### 8.7 Part 2: the game loop

The owner chose a smaller form on 2026-12-27: see `docs/plans/phase-22-part-2.md` and ADR 0023, which replace
this section and the six buddies of 8.1. The first design stays here as a record.

- The buddy's book: the writer picks a book for the buddy from cards with a length (a postcard poem of
  100 words, a short story of 1,000, a novella of 5,000, a novel of 20,000). Each word that the writer
  types moves the buddy's book. A bar shows the book's progress at all times.
- A finished book gives coins: the book's base reward times the Craft skill. A new book starts only when
  the writer picks one, so the reward phase has a clear start and end.
- Shop: about 8 outfits and 6 places (the desk, a café, a library, a train, a garden, a lighthouse). A
  locked item shows its shape and its price. Each item is pixel art in code. An outfit fits all six
  buddies, as one overlay for each buddy.
- Skills: Craft (more coins for each book) and Reputation (opens longer books). Each level costs more.
- Mail: after a finished book, a letter arrives at a 40% chance, from a cast of about 8 original
  characters (an editor, a fan, a rival, a bookseller and more). About 30 letters, in Vlo's own words.
  Some letters open a secret outfit or place. Mail never arrives while a book is in progress.
- Goals: about 15 long goals ("Finish the first book", "Write on 7 days in a row", "Write 10,000 words
  with your buddy"), with a tick and a date when done.
- The game state is one row in a new Dexie table `buddy` (a new Dexie version). The library backup holds
  it, so `BACKUP_VERSION` goes up. Sync is out of scope (section 3).

### 8.8 Privacy

- The privacy page (`src/features/policy/privacy.ts` and `docs/privacy.md`) gets an entry for the
  extension: what it counts, where the counts stay, and that it sends nothing over the network. Its
  `version` goes up.
- The store listing links to Vlo's privacy page.

## 9. Delivery

| Pull request | Content                                                                                                                                                  |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1            | The six buddies and their states, the first meeting, `/buddy`, the always-on-top window, the controls, accessibility, the Today, Note and Sprint panels. |
| 2            | The Ideas panel (prompts and the AI brainstorm) and Dictation.                                                                                           |
| 3            | The extension (Chrome build), `elsewhereByDay`, the privacy entry, the popup.                                                                            |
| 4            | The buddy in the editor, the Safari guide, the ADR.                                                                                                      |
| 5 and later  | Part 2, the game loop.                                                                                                                                   |

No migration. No new package. The owner publishes to the Chrome Web Store (a one-time fee of $5) and the
App Store. Ask before each.

## 10. Tests

- Unit: the word rule of `counter.ts` (letters, ends, password fields, modifiers, repeats), the relay's
  origin and shape checks, the daily cap, the goal and streak sums with `elsewhereByDay`, the idle and
  sleep timer, the zoom steps, the backup and sync merge of the new record.
- Browser: `/buddy` with the window (Chromium), the controls by keyboard, axe on the page and the window,
  Pen mode with the buddy open (US09 still sends nothing), the extension loaded unpacked in Chromium with a
  local page that copies the Google Docs typing frame. The tests never open Google Docs itself.
- By hand: Google Docs in Chrome, the Safari build on Sophie's Mac.

## 11. Left to the builder

- The exact pixel art and palette, within 8.1.
- The words of the prompts, the letters and the goals, in ASD-STE100 and in Vlo's voice.
- The file layout inside `src/features/buddy`.
- The exact sizes of the compact and expanded windows, within the browser limits.
