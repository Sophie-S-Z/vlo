# Phase 21: Revamp part 1, the front door

> **Status:** written on 2026-12-18 from the revamp audit ("Vlo revamp audit and upgrade guide", 2026-12-17).
> Shown to the product owner before the work. This plan covers part 1 of 4 of the audit's roadmap. Parts 2
> to 4 (quiet editor, come back, trust and scale) get their own plans after the gate of this part.

**Goal:** A new writer types the first word in under 30 seconds and two actions, with no account. A
returning writer never meets a sign-in wall. The owner can see how many new devices come back on day 1, 7
and 30. The leaderboard is opt-in and ranks writing days.

**Why:** The audit ranks these changes 1 to 4, 8 and 15: each one is small, and each one is high in effect.
Every later gain depends on writers who stay past the first visit.

**Spec:** the audit (Claude Doc), `docs/VLO_SPEC.md` ("needs no account to write"), ADR 0010, ADR 0012.

## Global constraints

- AGENTS.md section 1 and section 8 apply to each task. The owner runs every SQL change.
- Initial JavaScript stays under 250 KB gzip. Each pull request removes at least what it adds.
- No new package. No change to stored data (Dexie, `DOC_SCHEMA`, `BACKUP_VERSION`).
- Interface text and docs use ASD-STE100. Each new purpose of data goes on the privacy page with a new
  `version` and `date`.
- New migrations take these numbers, in this order: `0022_leaderboard_optin.sql`, `0023_address_caps.sql`,
  `0024_owner_returns.sql`. Each one needs 0018 to 0021 live first.

## Review focus

1. A device that had an account library and whose session ended. It must open the sign-in screen, not an
   empty library with no account. (Task 1 test.)
2. A writer with storage blocked (private mode). The start screen must still open the editor or say why.
   (Task 2 test.)
3. An older app version that calls `leaderboard` after migration 0022. It must still get rows with `words`.
   (Task 4 PGlite test.)
4. Many writers behind one address (a school). Per-address caps must be wide enough for a class of 30.
   (Task 5 PGlite test.)
5. A device that sends its first count today. It must not count as "did not come back" before day 7 has
   passed. (Task 6 PGlite test.)

---

## Pull request A: open straight into writing (branch `claude/revamp-front-door`)

### Task 1: Remove the sign-in wall (ADR 0020)

**Files:** `src/app/routes.tsx`, `src/lib/library.ts`, `src/features/account/SignInPage.tsx`, the tests
that use the wall, `docs/adr/0020-open-front-door.md`.

- `signInLoader` sends a visit to `/sign-in` only when `ACTIVE_ACCOUNT !== null` and no session is found.
  That library belongs to an account, so it needs the account. Every other signed-out visit goes on.
- Remove `guestChosen`, `chooseGuest` and the `GUEST` session key. Nothing else reads them.
- The sign-in screen leaves the main bundle (a lazy route), because it is no longer the first screen.
- Its footer link becomes "Write without an account": it opens the library with no account at `next`.
- ADR 0020 replaces the part of ADR 0010 that put the sign-in screen first. It keeps one library for each
  account.
- Tests: a signed-out first visit opens `/welcome`; a signed-out visit with projects opens the Library;
  a device with `ACTIVE_ACCOUNT` set and no session opens `/sign-in`.

### Task 2: One-screen start

**Files:** `src/features/onboarding/WelcomePage.tsx`, delete `HoldButton.tsx` and
`tests/unit/hold-button.test.tsx`, `tests/e2e/` files that walk the old steps.

- One screen. Heading "What are you writing?". Three large cards: Novel, Memoir, Poems (the templates
  `novel`, `memoir`, `poetry`). A link "Something else" shows the other six in the same card style.
- One tap on a card makes the project with the template's untitled name and opens the editor with the
  caret in the first item. No title step, no Pen step, no hold.
- One quiet line under the cards: "No AI. Your words stay on this device."
- "Skip" stays at the top. It goes to the Library.
- A selected or focused card meets 3:1 against a card at rest.
- If the save fails, the screen shows the message that the old step 3 showed.
- Test (e2e, `tests/e2e/first-word.spec.ts`): a new visitor reaches a typed word in the editor in two
  actions (tap Novel, type) and in under 30 seconds on the phone profile.

### Task 3: A sample project

**Files:** `src/features/onboarding/sample.ts` (new, loaded with a dynamic import), `WelcomePage.tsx`.

- A link under the cards: "Or look around a sample project". It makes one project named "Sample: The
  Lighthouse" with a short chapter (about 300 words), a short poem with indents and a stanza break, and two
  board cards. The text is original. The writer deletes it as any project.
- `createSampleProject(): Promise<{ projectId: string; firstItemId: string }>` uses the same functions as
  `createProject`. It adds nothing to the main bundle.
- Test (unit): the sample has the poem's spaces and indents intact after a load.

## Pull request B: the leaderboard is opt-in and ranks writing days (branch `claude/revamp-leaderboard`)

### Task 4: Migration 0022 and the board

**Files:** `supabase/migrations/0022_leaderboard_optin.sql`, `src/features/account/leaderboard.ts`,
`LeaderboardPage.tsx`, the profile form, the privacy page, `docs/adr/0021-leaderboard-optin.md`, a PGlite test.

- `profiles.on_leaderboard` defaults to `false`. The migration sets every row to `false` (owner decision
  in the plan review), so each writer chooses again.
- `leaderboard` returns a new column `days int`: the days in the period with words. It orders by `days`,
  then `words`. The `words` column stays, so older app versions keep working. The function needs a `drop`
  and a new `create`, because its return type changes. Keep the 25,000 cap and the `p_have` photos.
- The board shows Week, Month and Year, with "5 days" as the main number and the words as small text. It
  drops Today. The join switch says what the board shows: the name and the count of days and words.
- Privacy page: the leaderboard text says that it is off until the writer turns it on. Raise `version`.

## Pull request C: caps for each address (branch `claude/revamp-address-caps`)

### Task 5: Migration 0023

**Files:** `supabase/migrations/0023_address_caps.sql`, a PGlite test.

- A table `anon_hits (key text, kind text, at timestamptz)` with row level security and no policies, and an
  index on `(kind, key, at)`. A helper `vlo_hit(p_kind text, p_each int, p_all int) returns void` keys the
  caller with `vlo_sender_key()` (migration 0021). It raises `'busy'` past either cap in the last hour.
- Caps for one address in an hour, and for all: share links 20 and 600, comments 100 and 3,000, rooms 10
  and 300, new sync spaces 5 and 100. These replace the old caps for all (120, 600, 60, 20).
- Redefine each function from its newest version (0019 for `create_share`). Change only the cap lines.
- The daily `pg_cron` cleanup deletes `anon_hits` rows older than one day.

## Pull request D: do writers come back? (branch `claude/revamp-returns`)

### Task 6: Migration 0024 and the owner page

**Files:** `supabase/migrations/0024_owner_returns.sql`, `src/features/account/owner.ts`, `OwnerPage.tsx`
or a new small part file, the privacy page, a PGlite test.

- No new data leaves a device. The function reads the rows of `app_pings` that the daily count already
  sends.
- `owner_returns(p_weeks int)` returns one row for each week of first visits: `week date`, `new int`,
  `wrote int` (words on the first day), `day1 int` (a count on the next day), `day7 int` (a count on days
  7 to 13), `day30 int` (a count on days 30 to 36). A value is null until its days have passed. Only the
  owner can call it (`is_owner()`).
- The owner page shows the weeks as one table with percentages.
- Privacy page: one sentence says that the owner counts how many devices come back. Raise `version`.

## Steps for the owner (no code)

Do these first, in this order. Pull request B, C and D need step 1 done.

1. Run migrations 0018, 0019, 0020 and 0021 in the SQL Editor, in that order. The pull request text gives
   each check query. The audit found that 0020 is not live, so the leaderboard on `main` can fail now.
2. Deploy the file Worker (`docs/files-setup.md`). Then send its address, and a small pull request puts it
   in `.env` and in the CSP.
3. Supabase, Authentication: turn on leaked password protection, set the email code to expire after
   600 seconds, keep only exact redirect URLs, and turn on MFA for the owner account.

## Gate for part 2

The new e2e test shows the first word in under 30 seconds. The owner page shows day-1 and day-7 returns for
at least two weeks of new devices.
