# ADR 0023: The buddies write their own works, and the device keeps them

- Status: accepted
- Date: 2026-12-27

## Context

The owner found the first six buddies too close to real people, and asked for cute characters with goals of
their own. Each buddy now writes poems, stories and essays, and shows each one when it is finished
(`docs/plans/phase-22-part-2.md`). The design of part 2 (section 8.7) had a Dexie table, a new backup version,
skills and mail.

## Decision

- The buddies are a bunny, a calico kitten, a bear cub, a little ghost and a penguin. A writer who had one of
  the first six gets a new one and keeps its name (`OLD_BUDDIES` in `settings.ts`).
- One renderer draws the room, the desk and the buddy on a canvas of 80 by 60 pixels, or a cut of 40 by 40.
  Vlo and the extension use the same code. There are no image files.
- The words of the writer move the work of the buddy. The buddy reads `wordsByDay` and `elsewhereByDay` of all
  projects. It keeps the highest count of each day, so a deleted word takes nothing away and counts one time.
- Titles and first lines are hand-written lists (`pieces.ts`), with 18 works for each buddy. No AI writes them.
- A finished work gives one coin for each 10 words. Rooms and outfits cost coins, or open with a number of
  finished works.
- The state is one `localStorage` value, `vlo:buddy-works`, with no Dexie table and no new backup version. Two
  tabs that count the same words write the same state, because nothing in it is random.
- `items.ts` and `scene.ts` have no React, so the scripts of the extension stay small.

## Consequences

- The works stay on one device. Sync and the backup file do not hold them. A writer who clears the browser
  data loses the shelf. If writers ask for it, the state can move to the synced settings of the account.
- No migration, no new package, no network request.
- Skills and mail from the first design are out. The owner did not choose them.
