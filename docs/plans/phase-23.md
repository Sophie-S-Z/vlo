# Phase 23: Keep what writers earn. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or
> superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for
> tracking.

> **Status:** written on 2026-12-27 from the upgrade plan ("Vlo upgrade plan, December 2026", a Claude
> Doc). The owner chose this phase first and said "go". Built on 2026-12-27: every part is in pull request
> 116, one group of commits for each part, because this session may push to one branch only. The notes
> "As built" below give each change from the plan.

**Goal:** A buddy's works, coins and items never go away: the backup file and sync carry them, and a new
device gets the same buddy. The editor greets a returning writer at the last sentence. The first visit
installs less. The owner page says when the live database lacks a migration. Four small items of Phase 19
close.

**Why:** Today the buddy keeps its state only in `localStorage` (`vlo:buddy`, `vlo:buddy-works`). The backup
file and sync do not hold it, and Safari can clear a site's storage after 7 days. Other threads now add
coins and items, so each reward that a writer earns raises the cost of a loss.

**Architecture:** The two `localStorage` stores stay the working copy, so no buddy screen changes. A new
synced Dexie table `buddy` holds one row with the parts that go with the writer. A pure merge joins two
copies with no loss and no double count. A small keeper copies changes both ways. Each project backup
carries the row, and an import merges it.

**Tech stack:** React 19, TypeScript 6, Dexie 4, Vitest with `fake-indexeddb`, Playwright. No new package.
No migration.

**Spec:** the upgrade plan (Claude Doc, items B1, R3, T3, T4), `docs/superpowers/specs/2026-12-26-writing-buddy-design.md`,
ADR 0008 (sealed sync) and ADR 0023 (buddy works).

## Decisions for the owner

Each has a recommendation. The work starts with the recommendations unless the owner says otherwise.

| Id  | Question                                         | Recommendation                                                                                                                       |
| --- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| K1  | What goes with the writer to other devices?      | The buddy, its name, the room, the outfit, the works, the coins and the items. The zoom, the size, the panel and the home project stay on each device. |
| K2  | Two devices earn coins on the same day. Then?    | Each reward has an id, such as `work:bunny:3`. A merge keeps each id one time, so no coin counts twice and no coin goes away.          |
| K3  | Coin prices drop later. Do old buys give coins back? | No. Each buy keeps the price that the writer paid.                                                                                |
| K4  | How does the editor greet a returning writer?    | After 8 hours away, one quiet line over the text: "You stopped at: …" with the last sentence. One switch in Settings, Writing turns it off. |
| K5  | Reactions on comments (left open in Phase 19)?   | Not in this phase. They need a new document schema. The other four small items go in.                                                |

## Global constraints

- AGENTS.md sections 1 and 8 hold for every task. No migration. No new package.
- Pull requests: A (buddy safety), B (the greeting), C (a smaller first visit), D (the database check),
  E (Phase 19 items). As built: all five parts are in pull request 116, one group of commits for each.
- Pull request A changes `src/features/buddy/works.ts`. The coin and cosmetics threads change it too. Start A
  after their pull requests merge, or rebase A on them.
- A new Dexie version (16) adds the `buddy` table. Old data opens with no change.
- `BACKUP_VERSION` stays at 17. The new `buddy` key is optional, and the reader of 17 ignores keys that it
  does not know (`readBackup` in `src/features/backup/file.ts`).
- Privacy page: sync and the backup carry the buddy now. Raise `version` and set `date`
  (`src/features/policy/privacy.ts` and `docs/privacy.md`). Help gets the same words.
- Initial JavaScript stays under 250 KB gzip. Pen mode sends nothing.
- Interface text, docs and commit messages use ASD-STE100. No em dashes.

## Review focus

1. A writer who has state from before this phase: the first keeper run must keep every coin, work and item
   (Task A1 test "keeps the coins of an old store").
2. Two tabs open at once: the keeper must not write in a loop between `localStorage` and Dexie (Task A3 test
   "writes no row when nothing changed").
3. Two devices with different buddies: the merge keeps the works of both, and the work in progress never
   drops below 0 words (Task A1 test "two buddies").
4. A backup from another writer's library: the import merges, so the buddy and the coins of this device stay
   (Task A4 test).
5. A browser that refuses storage (a private window): the keeper must not throw, and the buddy works as
   before for that session (Task A3 test).

---

## Pull request A: the buddy in the backup and in sync (as built: in PR 116)

### Task A1: the shared buddy and its merge

**Files:**

- Create: `src/features/buddy/shared.ts`
- Modify: `src/features/buddy/works.ts` (`Career`: `earned` and `paid` in place of `coins`)
- Test: `tests/unit/buddy-shared.test.ts`, `tests/unit/buddy-works.test.ts`

**Interfaces:**

- Produces:
  - `Career.earned: Record<string, number>` (reward id to coins) and `Career.paid: Partial<Record<ItemId, number>>`
    (item to the price paid). `coinsOf(career: Career): number` is the sum of `earned` minus the sum of
    `paid`. `owned` goes away: an item is bought when `paid` has it.
  - `advance` adds `earned['work:<buddy>:<piece>'] = target / WORDS_PER_COIN` for each finished work.
  - `interface SharedBuddy { buddy: BuddyId | null; name: string; career: Career; lookAt: number }`.
    `lookAt` is the time of the last change of the buddy, the name, the room or the outfit.
  - `mergeShared(a: SharedBuddy, b: SharedBuddy): SharedBuddy`, pure.

- [ ] **Step 1: Write the failing tests**

`tests/unit/buddy-shared.test.ts`:

- "keeps each reward one time": `a.earned = { 'work:bunny:0': 30 }`, `b.earned = { 'work:bunny:0': 30, 'work:bunny:1': 30 }`. The merge has `coinsOf` 60.
- "keeps each buy": `a.paid = { glasses: 60 }`, `b.paid = { beret: 80 }`. The merge has both, and coins drop by 140.
- "takes the larger count of each day": `counted` `{ d1: 100 }` and `{ d1: 250, d2: 40 }` give `{ d1: 250, d2: 40 }`.
- "joins the works by buddy and number": the same work on both devices shows one time. The works sort by `on`, then by `piece`.
- "two buddies": a bunny's works on one device and a kitten's on the other both stay. `words` is the sum of `counted` minus the words of all works, and never below 0.
- "the newer look wins": the copy with the larger `lookAt` gives `buddy`, `name`, `room` and `outfit`.
- "is the same both ways": `mergeShared(a, b)` deep-equals `mergeShared(b, a)`, and `mergeShared(a, a)` deep-equals `a`.
- "takes the earlier start": `since` is the earlier day of the two, or the one that is not null.

`tests/unit/buddy-works.test.ts`:

- "keeps the coins of an old store": `cleanCareer({ coins: 75, owned: ['glasses'], works: [three works] })`
  gives `coinsOf` 75 and `paid.glasses` 60. The old coins become `earned.before` (coins plus the prices of
  the owned items, at the prices of that day).
- The tests of `advance`, `buy` and `owns` that exist now pass with `coinsOf` in place of `coins`.

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run tests/unit/buddy-shared.test.ts tests/unit/buddy-works.test.ts`
Expected: FAIL, because `shared.ts` and `coinsOf` do not exist.

- [ ] **Step 3: Write `coinsOf`, the new `Career` fields in `cleanCareer`, and `mergeShared` in `shared.ts`**

`mergeShared` joins with a per-key maximum (`counted`, `earned`, `paid`) and a union of works by
`<buddy>:<piece>`, then runs the loop of `advance` once with no new days, so a work that the joined words
finish now goes on the shelf. `seen` is the larger value, at most the number of works. Change each reader of
`career.coins` (`WorksPanel.tsx`, `BuddyPanel.tsx`) to `coinsOf`.

- [ ] **Step 4: Run them and see them pass**

Run: `npx vitest run tests/unit/buddy-shared.test.ts tests/unit/buddy-works.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**: "Join two copies of the buddy with no lost coins"

> **As built (Task A1 and A3):** one `lookAt` did not fit two stores. The buddy and the name take the newer
> `namedAt` of `settings.ts`. The room and the outfit take the newer `career.lookAt`, which `wear` and `buy`
> set from a time that the caller gives. A tie goes to the larger text key, so each device picks the same copy.
> `SharedBuddy` is `{ buddy, name, namedAt, career }`. No `buddyLook()` reader: the keeper reads `buddyStore`.

### Task A2: the `buddy` table syncs as a group of its own

**Files:**

- Modify: `src/lib/db.ts` (version 16: `buddy: 'id'`), `src/features/sync/clock.ts`, `src/features/sync/engine.ts`,
  `src/features/sync/merge.ts`
- Test: `tests/unit/sync-merge.test.ts`, `tests/unit/sync-engine.test.ts`

**Interfaces:**

- Produces: the row `{ id: 'buddy', shared: SharedBuddy }` in `db.buddy`. `SYNC_TABLES` has `'buddy'`.
  `OWN_SCOPE: ReadonlySet<SyncTable>` in `clock.ts` holds `projects`, `series` and `buddy`: a row of these
  tables is its own group, by its id. The three places in `engine.ts` that test
  `table === 'projects' || table === 'series'` read `OWN_SCOPE` in its place.

- [ ] **Step 1: Write the failing tests**

- `sync-merge.test.ts`, "a buddy row joins both copies": two versions of `buddy:buddy` with different works.
  `mergeRows` keeps the newer one with `mergeShared` of both, as it keeps the days of a project row.
- The engine test, "the first push sends the buddy group": a device with a buddy row and no project sends a
  rows blob for the group `buddy`, and a second device that pulls it has the same row.

- [ ] **Step 2: Run them and see them fail**

- [ ] **Step 3: Add the table, `OWN_SCOPE`, and the buddy branch of `mergeRows`**

- [ ] **Step 4: Run the two files and the whole `sync-*` set, and see them pass**

Run: `npx vitest run tests/unit/sync-*.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**: "Sync the buddy between the writer's devices"

### Task A3: the keeper

**Files:**

- Create: `src/features/buddy/keeper.ts`
- Modify: `src/app/App.tsx`, which starts sync, so the keeper runs on every screen (a dynamic import, as
  sync has)
- Test: `tests/unit/buddy-keeper.test.ts`

**Interfaces:**

- Consumes: `mergeShared`, the two stores (`changeCareer`, `setBuddySettings`, and a new `buddyLook()` reader
  of `settings.ts` that gives `buddy`, `name` and `lookAt`).
- Produces: `startKeeper(): () => void`. It copies a store change to `db.buddy` after 2 s of quiet, and a
  `db.buddy` change (from sync or an import) into the stores. It writes only when the merge differs from what
  is there. When a store change touches the buddy, the name, the room or the outfit, the keeper sets
  `lookAt` to the time of that change, so the pure functions of `works.ts` keep no clock.

- [ ] **Step 1: Write the failing tests**

- "copies a new work to the table": a change of `vlo:buddy-works` gives a row with that work after 2 s (fake timers).
- "brings a synced row into the stores": a row with one more work and more coins changes `useCareer` and the name.
- "writes no row when nothing changed": two runs with the same state make one write (count the `put` calls).
- "the first run keeps an old store": a store from before this phase and no row give a row with the same coins.
- "goes on with no storage": `safeStorage()` gives null, and `startKeeper` does not throw.

- [ ] **Step 2: Run it and see it fail**
- [ ] **Step 3: Write `startKeeper`**
- [ ] **Step 4: Run it and see it pass**
- [ ] **Step 5: Commit**: "Keep the buddy in the database of the library"

### Task A4: the backup carries the buddy

**Files:**

- Modify: `src/features/backup/backup.ts` (write and import), `src/features/backup/file.ts` (check the key)
- Test: `tests/unit/backup.test.ts`

**Interfaces:**

- Produces: the optional `Backup.buddy?: SharedBuddy`. The reader checks it with `cleanCareer` and
  `cleanBuddySettings`. An import calls `mergeShared` with the row on the device.

- [ ] **Step 1: Write the failing tests**

- "a backup holds the buddy": write a backup, read it back, and the buddy deep-equals the row.
- "an import joins the buddy": a device with 40 coins imports a backup with other works and 60 coins. The
  device has the works of both and the coins of both rewards.
- "a backup from before has no buddy": a file of version 17 with no `buddy` key opens, and the row stays.
- "a damaged buddy does not stop the import": a `buddy` key with wrong values opens the project and leaves
  the row as it was.

- [ ] **Step 2: Run them and see them fail**
- [ ] **Step 3: Write the backup part and the import merge**
- [ ] **Step 4: Run them and see them pass**
- [ ] **Step 5: Privacy page, Help, ADR 0025, STATUS**

ADR 0025 "The buddy goes with the writer" records K1 to K3. Privacy page: one sentence in the sync part and
one in the backup part. Raise both versions.

- [ ] **Step 6: Browser test** `tests/e2e/buddy-keep.spec.ts`: a buddy with a finished work, a backup
      download, a new browser context, an import, and the shelf shows the same work and coins.
- [ ] **Step 7: Run the checks of AGENTS.md section 5, then commit and open the pull request**

---

## Pull request B: the greeting at the last sentence (as built: in PR 116)

### Task B1: the last sentence

**Files:**

- Create: `src/features/editor/pickUp.ts`, `src/features/editor/PickUpLine.tsx`
- Modify: the editor screen that restores the caret (`lastPlace.ts` caller), `src/features/settings/SettingsPage.tsx`
  (Writing: "Show where I stopped"), `src/app/preferences.ts` (the switch, on by default)
- Test: `tests/unit/pick-up.test.ts`, `tests/e2e/pick-up.spec.ts`

**Interfaces:**

- Produces: `lastSentence(text: string, at: number): string | null`, pure. It gives the sentence that ends at
  or before `at`, at most 160 characters with an ellipsis at the start. `shouldGreet(place: Place | undefined, now: number): boolean`
  is true when the place is more than 8 hours old.

- [ ] **Step 1: Write the failing tests**

- "gives the sentence before the caret": `lastSentence('One. Two words here. Three', 20)` is `'Two words here.'`.
- "cuts a long sentence from the start": a 300-character sentence gives 160 characters that start with `…`.
- "gives null for an empty item".
- "a poem gives its last line": a line break ends a sentence in a poem.
- "greets only after 8 hours": `shouldGreet` with `at` 7 hours ago is false, and with 9 hours ago is true.

- [ ] **Step 2: Run it and see it fail**
- [ ] **Step 3: Write `pickUp.ts`, and `PickUpLine` over the text: "You stopped at: <sentence>". It goes away at
      the first key or after 12 s. The live region reads it one time. It never takes the focus.**
- [ ] **Step 4: Run the unit test and the browser test, and see them pass**
- [ ] **Step 5: Help, STATUS. Commit and open the pull request**

> **As built (Task B1):** `lastSentence(before)` takes the text before the caret, so it has no `at`. The switch
> is `pickUpLine` in `writingPrefs.ts` (writing switches of this device). The line is `NoteLine.tsx`, which
> Task E2 uses too.

## Pull request C: a smaller first visit (as built: in PR 116)

### Task C1: measure, then precache less

**Files:**

- Modify: `vite.config.ts` (`globPatterns`, `globIgnores`, a runtime cache rule for the files that leave the precache)
- Modify: `scripts/bundle-size.mjs` (a new limit for the precache total)
- Test: `tests/unit/precache.test.ts` (reads the built `dist/sw.js` manifest), the offline test in `tests/e2e/pwa.spec.ts`

- [ ] **Step 1: Build and record the precache total and the 20 largest files in the pull request text.**
- [ ] **Step 2: Write the failing test: the precache holds the interface fonts, the app code and the icons,
      and no writing font, editor scene photo or atmosphere photo. The total is under the new limit.**
- [ ] **Step 3: Move those files to a `CacheFirst` runtime cache, so a font or a scene works offline after its
      first use.**
- [ ] **Step 4: Run the unit test and `pwa.spec.ts`, and see them pass.** The offline test must still open
      the editor with no network.
- [ ] **Step 5: STATUS with the old and the new totals. Commit and open the pull request**

> **As built (Task C1):** the writing fonts and the backdrop photos were out of the install cache already. The
> KaTeX fonts and the Vietnamese and Cyrillic files of the interface fonts moved to first use. The check is in
> `npm run size` (`scripts/bundle-size.mjs`), because a unit test runs before the build in CI.

## Pull request D: the database check on the owner page (as built: in PR 116)

### Task D1: find the missing migrations

**Files:**

- Create: `src/features/account/schemaCheck.ts`
- Modify: `src/features/account/OwnerPage.tsx` (one line at the top when a check fails)
- Test: `tests/unit/schema-check.test.ts`

**Interfaces:**

- Produces: `NEEDED: readonly { migration: string; fn: string; args: Record<string, unknown> }[]`, one read-only
  function for each migration from 0018, and `missingMigrations(call): Promise<string[]>`. A missing function
  gives the PostgREST code `PGRST202`. Any other answer, an error of input too, means that the function exists.

- [ ] **Step 1: Write the failing tests** with a fake `call`: `PGRST202` for the function of 0024 gives
      `['0024']`; a `bad input` error gives `[]`; a network error gives `[]` and no line.
- [ ] **Step 2: Run it and see it fail**
- [ ] **Step 3: Write it. Only owner functions and read functions go in `NEEDED`, so a check writes nothing.**
- [ ] **Step 4: Run it and see it pass. Open the owner page in the browser with the fake project.**
- [ ] **Step 5: STATUS. Commit and open the pull request**

> **As built (Task D1):** the result is the first migration to run, `{ from, to } | null`. 0019, 0021 and 0023
> have no read function for the app roles, so their checks send a value that the database cannot read as its
> type, and no function body runs. 0022 adds no function, so the check of 0023 covers it.

## Pull request E: four small items of Phase 19 (as built: in PR 116)

Each item has its own test first and its own commit.

- [ ] **E1. A comment thread on a phone opens in a sheet from the bottom, at its words.** Browser test on the
      phone profile: a tap on the count beside a line opens the sheet, Escape closes it, and the focus goes
      back to the count.
- [ ] **E2. "Copy link to this paragraph" in the block menu.** The link opens the item at that paragraph, as
      the thread links do. Unit test of the address, and a browser test that opens it.
- [ ] **E3. "Set a word target" in the command menu (Mod-K).** It opens the dialog of `ItemDialogs.tsx`.
- [ ] **E4. A progress bar for each item with a target in the binder**, beside the text label, with
      `role="progressbar"` and its value. Axe passes in every theme.
- [ ] **Help, STATUS. Run the checks, then open the pull request.**

> **As built (E1 to E4):** the counts beside the lines were there already, so E1 is the sheet. E2 stores a Yjs
> place in the link (`?item=…&at=…`). E3 is a command menu action that opens the target of the toolbar
> (`TargetRing.tsx`), not the binder dialog.

## Gate for Phase 24

A restore of a backup and a second paired device bring back the same buddy, works and coins. The browser test
of Task A4 passes in CI. The owner tried the greeting and the smaller install.
