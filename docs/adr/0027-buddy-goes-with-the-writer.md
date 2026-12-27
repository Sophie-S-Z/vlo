# ADR 0027: The buddy goes with the writer

- Status: accepted
- Date: 2026-12-27
- Replaces: the part of ADR 0023 that keeps the works on one device

## Context

ADR 0023 kept the buddy in `localStorage` only (`vlo:buddy`, `vlo:buddy-works`). The backup file and sync did
not hold it, and Safari can clear the storage of a site after 7 days. More coins and items now come, so a loss
costs the writer more. The owner chose Phase 23, "Keep what writers earn" (`docs/plans/phase-23.md`).

## Decision

- A new Dexie table `buddy` (version 16) holds one row with the id `buddy`: the buddy, its name, the time of
  that choice (`namedAt`) and the career (`SharedBuddy` in `src/features/buddy/shared.ts`). The zoom, the
  size, the panel, the home project and the corner buddy stay on each device.
- The two `localStorage` stores stay the working copy, so no buddy screen changes. The keeper (`keeper.ts`)
  copies a change of the stores to the row after 2 seconds, and a new row into the stores. Each copy is a
  merge.
- Coins are a ledger. `earned` keeps the coins of each reward by an id, such as `work:bunny:3`. `paid` keeps
  the price of each buy. The balance is the sum of `earned` minus the sum of `paid`. A store from before this
  ADR keeps its coins as the reward `before`, and its items at the prices of that day.
- `mergeShared` joins two copies. Each map takes the larger value of each key: the count of each day, each
  reward and each price. The works join by buddy and number. The newer `namedAt` gives the buddy and the name,
  and the newer `lookAt` gives the room and the outfit. The merge gives the same result both ways, and a copy
  merged with itself does not change.
- The row syncs as a group of its own, as a series does (`OWN_SCOPE` in `sync/clock.ts`). An older Vlo skips
  the blob, because it does not know the table.
- Each project backup holds the buddy under the optional key `buddy`. An import joins it with the buddy on the
  device. `BACKUP_VERSION` stays at 17, because an older reader skips a key that it does not know.

## Consequences

- A restore of a backup, a new paired device or an account sync brings back the same buddy, works and coins.
- Two devices that count the same synced words get the same rewards, and the merge keeps each one time.
- A lower price later gives no coins back, because each buy keeps its price.
- Two buddies on two devices can hold the same words. The merge keeps the works of both, and the work in
  progress never drops below 0 words.
- Privacy page version 28. No migration, no new package, no new network request.
