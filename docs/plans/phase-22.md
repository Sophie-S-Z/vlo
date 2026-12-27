# Phase 22, Part 1: the writing buddy and the browser extension. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or
> superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for
> tracking.

**Goal:** A choice of six pixel buddies that the writer names, in an always-on-top window with the main
Vlo features, and a Chrome extension that counts the words of the writer's writing pages for that buddy.

**Architecture:** Vlo runs the buddy (way A of the design). A new lazy route `/buddy` renders the panel,
and in the Chrome family it moves the panel into a Document Picture-in-Picture window with a React
portal. The extension in `extension/` counts word keys on marked pages only and relays the counts through
its service worker and a content script on Vlo's own pages, with `window.postMessage`.

**Tech stack:** React 19, TypeScript 6, Dexie 4, Vite 8 (also for the extension build), Vitest, Playwright
(Chromium with the unpacked extension). No new package.

**Spec:** `docs/superpowers/specs/2026-12-26-writing-buddy-design.md` (approved 2026-12-27). Part 2, the
game loop (design 8.7), gets its own plan after the owner tries Part 1.

## Global constraints

- This session pushes to one branch, so the four pull requests of this plan go into pull request #107 as
  four groups of commits.
- AGENTS.md section 8 holds for every task. Only `src/lib/net.ts` makes requests. The extension makes none.
- No new package. Ask the owner before any store upload.
- Initial JavaScript stays under 250 KB gzip. `/buddy`, the editor buddy and the Assistant load lazily.
- Pen mode sends nothing and loads no AI code, with the buddy open too.
- No buddy has a name from Vlo. The name field starts empty. A name is 1 to 24 characters after a trim.
- Six buddies: `poet`, `student`, `diarist`, `cat`, `robot`, `author`. The four people take four skin tones
  (0 to 3).
- Sprites are 32 by 32 pixels. Zoom is 75% to 200% in steps of 25%. Hit targets are at least 44 by 44.
- Sleep after 60,000 ms with no key. One nudge bubble after 600,000 ms of sleep.
- The live region speaks at 25%, 50%, 75% and 100% of the goal, at a sprint end, and never for each word.
- Words from other sites: only on marked pages ("Creative writing" or "Essay"). At most 25,000 a day.
- `elsewhereByDay` adds to the words-a-day goal, its streak and the month challenge. It does not add to a
  deadline, a goal to cut, the daily count, the leaderboard or the owner page.
- All interface text, docs and commit messages use ASD-STE100. No em dashes.
- PR #106 changes `src/app/routes.tsx` and `src/features/policy/privacy.ts`. Start each pull request from
  the newest `origin/main`, after #106 merges or rebased on it.

## Review focus

1. The service worker of MV3 stops after about 30 s with no events. Words typed while no Vlo tab is open
   must stay in `chrome.storage.local`, never only in memory (Task 10, `ledger` tests).
2. A word typed at 23:59 and sent after midnight counts for the day of the key, not of the delivery
   (Task 10 and Task 9 tests).
3. Two Vlo tabs with `/buddy`, or a lost reply, must not count a batch twice. Each batch has an id, and the
   page keeps the ids that it wrote (Task 9 test).
4. A home project that the writer deleted, or no project at all: batches stay in the ledger until a home
   project exists, and the Today panel asks for one (Task 5 and Task 9 tests).
5. The browser closes the window (the opener reloads, or a video takes the one window slot): the panel
   comes back to the tab with no error (Task 4 test with a fake window).

---

## Pull request 1: the buddies, the first meeting, the window, Today, Note and Sprint

### Task 1: Buddy data and settings

**Files:**
- Create: `src/features/buddy/buddies.ts`, `src/features/buddy/settings.ts`
- Test: `tests/unit/buddy-data.test.ts`

**Interfaces:**
- Produces:
  - `type BuddyId = 'poet' | 'student' | 'diarist' | 'cat' | 'robot' | 'author'`
  - `type Mood = 'idle' | 'typing' | 'sleeping' | 'cheer'`
  - `interface Buddy { id: BuddyId; label: string; tones: number; palette(tone: number): readonly string[]; frames: Record<Mood, readonly (readonly string[])[]> }`.
    A frame is 32 strings of 32 characters. `.` is clear, and `0` to `9` index the palette.
    Frame counts: idle 2, typing 4, sleeping 2, cheer 2.
  - `BUDDIES: readonly Buddy[]` in the order of the type.
  - `interface BuddySettings { buddy: BuddyId | null; tone: number; name: string; zoom: number; size: 'compact' | 'expanded'; panel: 'today' | 'note' | 'sprint' | 'ideas'; homeProjectId: string | null; showInEditor: boolean; hidden: boolean }`
  - `cleanBuddySettings(raw: unknown): BuddySettings`, `buddyStore: LocalStore<BuddySettings>` (key `vlo:buddy`),
    `useBuddySettings(): BuddySettings`, `setBuddySettings(change: Partial<BuddySettings>): void`.
  - `cleanName(text: string): string | null` (trim, 1 to 24 characters, else null).
  - `stepZoom(zoom: number, by: -1 | 0 | 1): number` (0 resets to 100).

- [ ] **Step 1: Write the failing tests**

```ts
test('six buddies, each frame 32 by 32 in its palette', () => {
  expect(BUDDIES.map((b) => b.id)).toEqual(['poet', 'student', 'diarist', 'cat', 'robot', 'author']);
  for (const b of BUDDIES)
    for (let tone = 0; tone < b.tones; tone++)
      for (const frames of Object.values(b.frames))
        for (const frame of frames) {
          expect(frame).toHaveLength(32);
          for (const row of frame) {
            expect(row).toHaveLength(32);
            for (const c of row) if (c !== '.') expect(Number(c)).toBeLessThan(b.palette(tone).length);
          }
        }
});
test('people take four tones, the cat and the robot one', () => {
  expect(BUDDIES.map((b) => b.tones)).toEqual([4, 4, 4, 1, 1, 4]);
});
test('damaged settings give the defaults, with no buddy and no name', () => {
  expect(cleanBuddySettings('x')).toMatchObject({ buddy: null, name: '', zoom: 100, size: 'expanded', showInEditor: true });
  expect(cleanBuddySettings({ buddy: 'dragon', tone: 9, zoom: 130 })).toMatchObject({ buddy: null, tone: 0, zoom: 125 });
});
test('a name is 1 to 24 characters after a trim', () => {
  expect(cleanName('  Juniper ')).toBe('Juniper');
  expect(cleanName('   ')).toBeNull();
  expect(cleanName('x'.repeat(25))).toBeNull();
});
test('zoom steps stay from 75 to 200', () => {
  expect(stepZoom(75, -1)).toBe(75);
  expect(stepZoom(200, 1)).toBe(200);
  expect(stepZoom(150, 0)).toBe(100);
});
```

- [ ] **Step 2: Run `npx vitest run tests/unit/buddy-data.test.ts`.** Expected: FAIL, the modules do not exist.
- [ ] **Step 3: Implement the two files.** `buddyStore` uses `localStore` from `src/app/localStore.ts`. A zoom
  off the grid rounds to the nearest step. Draw the six buddies of design 8.1 as original art.
- [ ] **Step 4: Run the test again.** Expected: PASS.
- [ ] **Step 5: Commit** `Add the six buddies and their settings`.

### Task 2: The key rule, the mood and the sprite

**Files:**
- Create: `src/features/buddy/keys.ts`, `src/features/buddy/mood.ts`, `src/features/buddy/BuddySprite.tsx`,
  `src/features/buddy/useTypingPulse.ts`
- Test: `tests/unit/buddy-keys.test.ts`, `tests/unit/buddy-mood.test.ts`

**Interfaces:**
- Consumes: `BUDDIES`, `Mood`, `useBuddySettings` (Task 1).
- Produces:
  - `type KeyKind = 'letter' | 'end' | 'other'`
  - `keyKind(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'repeat' | 'isComposing'>): KeyKind | null`
    (null for a key that never counts: a modifier, a repeat, a composing key).
  - `isWritingTarget(target: EventTarget | null): boolean` (an input that is not a password, a text area, a
    `contenteditable` element, or any element in a document whose `designMode` is `on`).
  - `class WordTally { add(kind: KeyKind): boolean; compositionEnd(): void; take(): { words: number; keys: number } }`.
    `add` returns true when a word ends. `compositionEnd` ends a word (IME input).
  - `moodAt(input: { lastKeyAt: number | null; cheerUntil: number; now: number }): Mood`, `SLEEP_MS = 60_000`,
    `TYPING_MS = 1_500`, `NUDGE_MS = 600_000`, `showNudge(lastKeyAt: number | null, now: number, shown: boolean): boolean`.
  - `<BuddySprite buddy={BuddyId} tone={number} name={string} mood={Mood} size={number} />`: a canvas
    with `role="img"` and the label `${name} is typing | is asleep | is happy | is waiting`.
  - `useTypingPulse(): { lastKeyAt: number | null; pulse(keys: number): void }`. It listens to `keydown` in
    writing targets of the window it gets, and to the `vlo:buddy` `BroadcastChannel`.

- [ ] **Step 1: Write the failing tests.** `buddy-keys.test.ts`: `'a'`, `'é'` and `'7'` are letters; `' '`,
  `'Enter'`, `'Tab'`, `'.'` and `','` are ends; `'Shift'` is other; Ctrl, Cmd, Alt, `repeat` and
  `isComposing` give null; a password input is not a writing target, a `contenteditable` div is; "hi there."
  typed key by key gives 2 words; "  .." gives 0 words; `compositionEnd` after letters gives 1 word.
  `buddy-mood.test.ts`: `moodAt` gives sleeping when `lastKeyAt` is null, typing at 1,000 ms after a key,
  idle at 2,000 ms, sleeping at 60,000 ms, and cheer while `now < cheerUntil`; `showNudge` is true at
  660,000 ms and false when `shown`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/buddy-keys.test.ts tests/unit/buddy-mood.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** A letter is `/^[\p{L}\p{N}]$/u`. `BuddySprite` draws with `fillRect` on a
  32 by 32 canvas, scaled with CSS and `image-rendering: pixelated`. It steps frames every 250 ms while the
  mood is typing and every 600 ms otherwise. With `prefers-reduced-motion` or `data-calm="true"` it draws
  frame 0 only. `keys.ts` imports nothing from the app, because the extension imports it too.
- [ ] **Step 4: Run the tests again.** Expected: PASS.
- [ ] **Step 5: Commit** `Add the buddy's key rule, moods and sprite`.

### Task 3: The first meeting

**Files:**
- Create: `src/features/buddy/MeetBuddy.tsx`
- Test: `tests/e2e/buddy.spec.ts` (new, grows in Tasks 4 and 5)

**Interfaces:**
- Consumes: Task 1, `BuddySprite`.
- Produces: `<MeetBuddy onDone={() => void} onLater={() => void} />`, a dialog (`src/ui` dialog) with two
  steps. Done saves `buddy`, `tone` and `name` with `setBuddySettings`.

- [ ] **Step 1: Write the failing browser test** `first meeting: pick a buddy, then name it`: open `/buddy`;
  expect the heading "Meet your writing buddy"; expect six radio buttons in a radio group; ArrowRight moves
  the choice; pick "The poet"; pick the third skin tone; Next; expect the name field to be empty and "Done"
  to be off; type "Juniper"; Done; expect the label "Juniper is waiting". A second test, `not now`:
  "Not now" closes the dialog and the page shows "Meet your buddy". Axe finds no violations in the dialog.
- [ ] **Step 2: Run** `npx playwright test tests/e2e/buddy.spec.ts`. Expected: FAIL (no route yet; Task 4
  adds it, so run Tasks 3 and 4 together if the executor prefers).
- [ ] **Step 3: Implement `MeetBuddy`.** The tone buttons show only for a buddy with 4 tones.
- [ ] **Step 4: Commit** `Add the first meeting with the buddy` after Task 4 makes the test pass.

### Task 4: The buddy page and the always-on-top window

**Files:**
- Create: `src/features/buddy/BuddyPage.tsx`, `src/features/buddy/BuddyPanel.tsx`, `src/features/buddy/buddyWindow.ts`
- Modify: `src/app/routes.tsx` (a top-level lazy route `/buddy` with `errorElement` and the sign-in loader)
- Test: `tests/e2e/buddy.spec.ts`, `tests/unit/buddy-window.test.ts`

**Interfaces:**
- Consumes: Tasks 1 to 3.
- Produces:
  - `canFloat(): boolean` (true when `window.documentPictureInPicture` exists).
  - `openBuddyWindow(size: 'compact' | 'expanded'): Promise<Window | null>`: `requestWindow` with
    `COMPACT = { width: 240, height: 200 }` or `EXPANDED = { width: 380, height: 560 }`, then copies each
    style sheet and the `data-theme`, `data-tone`, `data-atmosphere` and `data-calm` of `<html>`, and keeps
    them in step with a `MutationObserver` until the window closes.
  - `openPlainWindow(): Window | null`: `window.open('/buddy?window=1', 'vlo-buddy', 'popup,width=380,height=560')`.
  - `<BuddyPanel host={Window} />`: the buddy, the size and zoom buttons, and the panel tabs
    (Today, Note, Sprint, Ideas). Mod and minus, Mod and plus and Mod and 0 zoom in the host window.
- [ ] **Step 1: Write the failing tests.** Unit: `canFloat` is false with no API. Browser: `pop out in
  Chromium` with an init script that defines `documentPictureInPicture.requestWindow` to return
  `window.open('about:blank', '', 'popup')`: click "Pop out"; expect the popup to hold the buddy and the
  tab to show "The buddy is in its own window"; close the popup; expect the panel back in the tab with no
  page error (review focus 5). `zoom by keyboard`: Mod and plus twice gives 150%, Mod and 0 gives 100%.
  `no float API`: with the API removed, "Pop out" opens `/buddy?window=1` and the page says the window
  does not stay on top. Axe on `/buddy` passes.
- [ ] **Step 2: Run** the browser and unit tests. Expected: FAIL.
- [ ] **Step 3: Implement.** The panel renders with `createPortal` into the window's `body`. Listen to
  `pagehide` on the window to return the panel. The size buttons call `resizeTo` in the click. The panel
  shows the nudge bubble when `showNudge` is true, and "Hide the buddy" (`hidden`) removes the sprite and
  keeps the panels. Before the first meeting, the page shows `MeetBuddy`.
- [ ] **Step 4: Run the tests again.** Expected: PASS.
- [ ] **Step 5: Commit** `Add the buddy page and the always-on-top window`.

### Task 5: Today, Note and Sprint panels

**Files:**
- Create: `src/features/buddy/home.ts`, `src/features/buddy/TodayPanel.tsx`, `src/features/buddy/NotePanel.tsx`,
  `src/features/buddy/SprintPanel.tsx`
- Test: `tests/unit/buddy-home.test.ts`, `tests/e2e/buddy.spec.ts`

**Interfaces:**
- Consumes: `todayGoal`, `setGoals` (`progress.ts`), `streakOf`, `dayKey` (`streaks.ts`), `captureNote`
  (`capture.ts`), `startSession`, `endSession` (`sessions.ts`), the places of `vlo:places`
  (`src/features/editor/places.ts`).
- Produces:
  - `homeProjectId(chosen: string | null, projectIds: readonly string[], lastPlaceProjectId: string | null): string | null`.
  - `milestone(before: number, after: number, goal: number): 25 | 50 | 75 | 100 | null` (the highest one crossed).
  - `wordsSince(start: Readonly<Record<string, number>>, now: Readonly<Record<string, number>>): number`
    (the sum of `now` minus the sum of `start`, at least 0).
  - `SPRINT_MINUTES = [10, 15, 25, 45] as const`.
- [ ] **Step 1: Write the failing tests.** Unit: `homeProjectId` keeps a chosen id that exists, takes the
  last place when the chosen project is gone, and gives null with no projects (review focus 4).
  `milestone(240, 260, 1000)` is 25; `milestone(700, 1000, 1000)` is 100; `milestone(10, 20, 1000)` is null.
  `wordsSince({ d1: 5 }, { d1: 9, d2: 3 })` is 7. Browser: with goals off, Today shows the words and
  "Turn on goals", which turns on the project's goals; Note saves a note and the Inbox of the home project
  holds it; a 10-minute sprint with a mocked clock ends with the buddy's cheer and a session in the project.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.** A polite live region in `BuddyPanel` reads `milestone` and the sprint end.
  The project picker lists the Library's projects by title.
- [ ] **Step 4: Run** the tests. Expected: PASS. Then run `npm run typecheck`, `npm run lint`,
  `npm run format:check`, `npm test`, `npm run build` and `npm run size`. Expected: all pass, initial
  JavaScript under 250 KB.
- [ ] **Step 5: Commit** `Add the Today, Note and Sprint panels of the buddy`, then push and open pull request 1.

## Pull request 2: Ideas and dictation

### Task 6: The Ideas panel

**Files:**
- Create: `src/features/buddy/ideas.ts`, `src/features/buddy/IdeasPanel.tsx`
- Modify: `src/features/ai/AssistantPanel.tsx` (two optional props)
- Test: `tests/unit/buddy-ideas.test.ts`, `tests/e2e/buddy.spec.ts`

**Interfaces:**
- Consumes: the note box text of `NotePanel` (lift the text state into `BuddyPanel` so both panels share it).
- Produces: `IDEAS: Readonly<Record<'novel' | 'memoir' | 'poetry', readonly string[]>>` (20 prompts each);
  `AssistantPanel` props `initialAction?: ActionId` and `initialTopic?: string`, used only for the first render.
- [ ] **Step 1: Write the failing tests.** Unit: each group has 20 prompts, no prompt repeats, no prompt
  has an em dash. Browser: a Pen project shows "Flesh it out" off with the reason and a link to the mode
  dialog, and the network log shows no AI chunk load; a Co-writer project opens the Assistant on
  Brainstorm with the note text as the topic.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.** `IdeasPanel` imports `AssistantPanel` with a dynamic import, only in Co-writer
  mode. `AssistantPanel` gets `item={undefined}` and `kind={null}`.
- [ ] **Step 4: Run** the tests and `npx playwright test tests/e2e/assistant.spec.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `Add the Ideas panel of the buddy`.

### Task 7: Dictation into the note box

**Files:**
- Modify: `src/features/voice/useSpeech.ts`
- Create: `src/features/buddy/DictateButton.tsx`
- Test: `tests/e2e/buddy.spec.ts`, and the current `tests/e2e/voice*.spec.ts` files

**Interfaces:**
- Produces: `useDictationTo(put: (text: string) => void, language: string | undefined, onDone: () => void)`
  with the same return value as `useDictation`. `useDictation(editor, …)` becomes
  `useDictationTo((text) => insertDictation(editor, text), …)`.
- [ ] **Step 1: Write the failing browser test** `dictation fills the note box`, with the fake speech
  engine of the current voice tests: Record, speak, Stop; expect the words in the note box; "Copy" puts them
  on the clipboard.
- [ ] **Step 2: Run** it. Expected: FAIL.
- [ ] **Step 3: Implement.** The button obeys the same mode rules as "Speak to write" in the editor.
- [ ] **Step 4: Run** the new test and the current voice tests. Expected: PASS.
- [ ] **Step 5: Commit** `Add dictation to the buddy's note box`, run the six checks, push, open pull request 2.

## Pull request 3: the extension and the words from writing pages

### Task 8: `elsewhereByDay`

**Files:**
- Modify: `src/lib/db.ts` (the optional field in the project settings type, no index, so no Dexie version),
  `src/features/progress/progress.ts`, `src/features/progress/Goals.tsx`, `src/features/progress/MonthCalendar.tsx`,
  `src/features/sprints/sprint.ts` callers, `src/features/backup/file.ts` (the check; `BACKUP_VERSION`
  stays at 17, because the field is optional), `src/features/sync/merge.ts`
- Create: `src/features/buddy/elsewhere.ts`
- Test: `tests/unit/buddy-elsewhere.test.ts`, `tests/unit/backup.test.ts`, `tests/unit/sync-merge.test.ts`

**Interfaces:**
- Produces:
  - `goalDays(settings: Project['settings']): Readonly<Record<string, number>>`: `wordsByDay` when a
    deadline is set, else the sum of `wordsByDay` and `elsewhereByDay` for each day. Every goal, streak and
    challenge caller uses it. `dailyCount.ts` keeps `wordsByDay`.
  - `ELSEWHERE_DAY_CAP = 25_000`, `addElsewhere(projectId: string, words: Readonly<Record<string, number>>): Promise<void>`
    (one Dexie transaction, each day capped, `updatedAt` set).
- [ ] **Step 1: Write the failing tests.** `goalDays` sums the two records without a deadline and ignores
  `elsewhereByDay` with one; `addElsewhere` caps a day at 25,000; the daily count ignores `elsewhereByDay`;
  a backup with `elsewhereByDay` imports, and a damaged one fails with the "settings are wrong" message;
  the sync merge keeps the larger count of each day of `elsewhereByDay`, as for `wordsByDay`.
- [ ] **Step 2: Run** the three files. Expected: FAIL.
- [ ] **Step 3: Implement.** Generalize `daysOf` and `withDays` in `merge.ts` over the two keys.
- [ ] **Step 4: Run** them and `npx vitest run tests/unit/streaks.test.ts tests/unit/progress*.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `Count words from writing pages toward goals and streaks`.

### Task 9: The page side of the relay

**Files:**
- Create: `src/features/buddy/relay.ts`
- Modify: `src/features/buddy/BuddyPage.tsx`
- Test: `tests/unit/buddy-relay.test.ts`

**Interfaces:**
- Produces:
  - `interface Batch { id: string; words: Record<string, number>; keys: number }` (words by day key).
  - `readBatch(event: MessageEvent, origin: string): Batch | null` (null unless `event.origin === origin`,
    `event.data.source === 'vlo-extension'` and the shape is right: a day key `YYYY-MM-DD`, whole words 0
    to 25,000, keys 0 to 100,000).
  - `postHost(on: boolean): void` (posts `{ source: 'vlo-page', type: 'host', on }` to the own window).
  - `postAck(id: string): void`.
  - `takeBatch(batch: Batch, homeId: string | null, seen: Set<string>): Promise<boolean>` (writes with
    `addElsewhere`, skips a seen id, gives false with no home project so no ack goes out).
- [ ] **Step 1: Write the failing tests.** A message from another origin or with a wrong shape gives null; a
  batch id taken twice writes once (review focus 3); with no home project nothing is written and the result
  is false (review focus 4); a batch with words for yesterday writes them to yesterday (review focus 2).
- [ ] **Step 2: Run** `npx vitest run tests/unit/buddy-relay.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** `BuddyPage` posts host on while it is open, pulses the buddy with
  `batch.keys`, and acks each taken batch.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `Take word counts from the extension on the buddy page`.

### Task 10: The Chrome extension

**Files:**
- Create: `extension/manifest.json`, `extension/chrome.d.ts`, `extension/marks.ts`, `extension/ledger.ts`,
  `extension/counter.ts`, `extension/background.ts`, `extension/bridge.ts`, `extension/popup.html`,
  `extension/popup.ts`, `extension/store-listing.md`, `scripts/build-extension.mjs`, `tsconfig.extension.json`
- Modify: `package.json` (script `extension`), `tsconfig.json` (reference), `eslint.config.js` (the network
  rule on `extension/**`), `.gitignore` (`dist-extension/`)
- Test: `tests/unit/extension-marks.test.ts`, `tests/unit/extension-ledger.test.ts`, `tests/e2e/extension.spec.ts`,
  `tests/fixtures/docs-like.html`

**Interfaces:**
- Consumes: `keyKind`, `isWritingTarget`, `WordTally` (Task 2), the message shapes of Task 9.
- Produces:
  - `markKey(url: string): string | null`: origin and path with no query and no hash; for
    `docs.google.com/document/d/<id>/…` the key ends at the id; null for a page that is not `http` or `https`.
  - `type Mark = 'creative' | 'essay'`.
  - `ledger.ts` over a `StorageArea`-like `{ get, set }`: `addWords(store, day: string, words: number, keys: number): Promise<void>`,
    `nextBatch(store): Promise<Batch | null>` (all pending days, one id), `ack(store, id: string): Promise<void>`.
  - Messages to the background: `{ type: 'mark?' }` (reply `Mark | null` for `sender.tab.url`),
    `{ type: 'mark', key: string, mark: Mark | null }`, `{ type: 'count', day, words, keys }`,
    `{ type: 'host', on }` and `{ type: 'ack', id }` from `bridge.ts`.
  - Manifest V3: `permissions: ["storage", "activeTab"]`; `counter.js` on `<all_urls>` with `all_frames`
    and `match_about_blank`, `exclude_matches` for Vlo's hosts; `bridge.js` on
    `https://vlo-eight.vercel.app/*` and `http://localhost/*` only (a match pattern cannot name Vlo's
    previews alone, and `*.vercel.app` would give the counts to any Vercel site);
    `background.js` as the service worker; no `host_permissions`, no remote code.
- [ ] **Step 1: Write the failing unit tests.** `markKey`: query and hash go away; two Docs links of one
  document give one key; `chrome://extensions` gives null. `ledger`: words from two days stay as two days;
  the ledger survives a new module instance on the same store (review focus 1); `ack` with the batch id
  clears only that batch's days and keeps words added after `nextBatch`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/extension-marks.test.ts tests/unit/extension-ledger.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement the extension.** `counter.ts` asks `mark?` at load and adds its `keydown` and
  `compositionend` listeners only for a marked page, and again on a `mark-changed` message. It sends a
  `count` every 2 s when the tally is not empty, with the local date of the key as `YYYY-MM-DD`. The
  background keeps the host tab's id from the `host` message (`sender.tab.id`). The popup shows today's
  words from writing pages, the mark of the active tab with "Creative writing", "Essay" and "Neither",
  "Open the buddy" (focus the host tab, else open `/buddy` in a new tab), the list of marks with a
  remove button for each, and "Pause counting" (`paused` in `chrome.storage.local`, which `counter.ts`
  reads). `scripts/build-extension.mjs` calls Vite's `build()` once
  for each entry in IIFE format into `dist-extension/`, copies the manifest and the popup, and writes
  `dist-extension.zip` with the `jszip` that Vlo already has.
- [ ] **Step 4: Write the browser test** `extension.spec.ts`: launch Chromium with
  `launchPersistentContext` and `--load-extension=dist-extension`; serve `docs-like.html` (an `about:blank`
  frame with a `designMode` body, as Google Docs has); type "one two three " before a mark and expect no
  count; mark the page as Essay through the popup page; type "four five six "; open `/buddy` with a home
  project; expect today's words from writing pages to be 3; a password field on the page counts nothing.
- [ ] **Step 5: Run** `npm run extension && npx playwright test tests/e2e/extension.spec.ts`. Expected: PASS.
- [ ] **Step 6: Commit** `Add the Vlo browser extension`.

### Task 11: Privacy and the store text

**Files:**
- Modify: `src/features/policy/privacy.ts` (raise `version` by one from main, set `date`), `docs/privacy.md`
- Test: `tests/unit/privacy.test.ts`, `tests/unit/privacy-page.test.tsx`

- [ ] **Step 1:** Add the section "The Vlo browser extension": it counts keys only on pages that the writer
  marks, it keeps the counts and the marks on the device, it gives them only to the open Vlo tab, and it
  sends nothing over the network. Put the same words in `docs/privacy.md` and `extension/store-listing.md`.
- [ ] **Step 2: Run** the two privacy tests. Expected: PASS.
- [ ] **Step 3: Commit** `Describe the extension on the privacy page`, run the six checks, push, open pull request 3.

## Pull request 4: the editor buddy, Safari, help and records

### Task 12: The buddy in the editor

**Files:**
- Create: `src/features/buddy/EditorBuddy.tsx`
- Modify: `src/features/project/ProjectPage.tsx` (one lazy element beside the editor),
  `src/features/focus/FocusControls.tsx` ("Show the buddy" checkbox item)
- Test: `tests/e2e/buddy.spec.ts`, `tests/e2e/network.spec.ts`

**Interfaces:**
- Consumes: `BuddySprite`, `useBuddySettings`, `keyKind`.
- Produces: `<EditorBuddy />`: 64 by 64 CSS pixels in the bottom corner; "Meet your buddy" before the first
  meeting; a click opens `/buddy`. It posts `{ keys }` on the `vlo:buddy` channel for each key in the editor.
- [ ] **Step 1: Write the failing tests.** The buddy types while the writer types in the editor; "Show the
  buddy" off removes it; with `/buddy` open in a second page, typing in the editor makes that buddy type.
  The US09 Pen test in `network.spec.ts` still sees no request with the editor buddy on.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** them, `npm run build` and `npm run size`. Expected: PASS, initial JavaScript under 250 KB.
- [ ] **Step 5: Commit** `Add the buddy to the editor`.

### Task 13: Safari guide, help, ADR and status

**Files:**
- Create: `docs/extension-setup.md`, `docs/adr/00NN-writing-buddy.md` (the next free number after #106)
- Modify: `src/features/help/help.ts` (a "Write with a buddy" entry), `docs/STATUS.md`, `AGENTS.md`
  (the `extension` command, `extension/` in "Where things are")
- Test: `tests/unit/help*.test.ts` if they exist

- [ ] **Step 1:** Write `docs/extension-setup.md` for Sophie's MacBook Air (Apple M5, macOS): install the
  newest Xcode from the Mac App Store; `npm ci && npm run extension`;
  `xcrun safari-web-extension-packager dist-extension --app-name "Vlo Buddy" --macos-only`; build and run
  in Xcode; Safari, Settings, Advanced, "Show features for web developers"; Develop, "Allow unsigned
  extensions"; turn on the extension in Safari Settings, Extensions. Then the Chrome steps: `chrome://extensions`,
  Developer mode, "Load unpacked". End with what each store needs (Chrome: a one-time fee of $5; App Store: an
  Apple Developer Program account), and that the owner asks first.
- [ ] **Step 2:** Write the ADR (way A, Document Picture-in-Picture, writing pages, `elsewhereByDay`), the
  help entry, the STATUS entry and the AGENTS lines.
- [ ] **Step 3: Run** the six checks. Expected: all pass.
- [ ] **Step 4: Commit** `Add the extension guide, help and records`, push, open pull request 4.
