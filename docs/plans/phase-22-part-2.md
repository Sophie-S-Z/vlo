# Phase 22, Part 2: new buddies with their own works. Implementation plan

**Goal:** Five cute original buddies that write their own poems, stories and essays while the writer writes,
and show each finished work as a small book cover.

**Architecture:** One pixel renderer draws the room, the desk and the buddy for the buddy page, the pop-out
window, the editor and the extension. A small device store holds the buddy's works, coins and items. It takes
its progress from the day records that Vlo already keeps.

**Spec:** `docs/superpowers/specs/2026-12-26-writing-buddy-design.md`, section 8.7. The owner's decisions of
2026-12-27 below replace that section where they differ.

## The owner's decisions (2026-12-27)

- Buddies: a bunny with one floppy ear, a calico kitten, a honey bear cub with a neutral slate scarf, a round
  little ghost, and a classic penguin. The people, the robot and the duckling are out.
- The buddy chooses each work, as a surprise. Vlo shows the form and the length first, then the title.
- A finished work goes on the shelf. It opens rooms and outfits, and it gives coins for the shop.
- The shelf shows a small book cover with the title, the first line and the word count.

## Rules

- No new package, no migration, no AI and no network request. Titles and first lines are hand-written.
- A day with no writing costs nothing: no text about missed days, and no lost progress.
- A writer who has an old buddy gets a new one and keeps its name: poet to ghost, student and robot to
  penguin, diarist to bunny, cat to kitten, author to bear.
- Progress counts each word one time. A deleted word does not take progress away, and typing it again does
  not add progress twice (`counted`, the highest count of each day).
- The store is `vlo:buddy-works` in `localStorage`, beside `vlo:buddy`. It stays on the device.

## Files

| File                                        | Use                                                             |
| ------------------------------------------- | --------------------------------------------------------------- |
| `src/features/buddy/pixels.ts`              | The small drawing helpers.                                      |
| `src/features/buddy/rooms.ts`               | The six rooms, the desk and the shelf.                          |
| `src/features/buddy/figures.ts`             | The five buddies, their poses and the outfits.                  |
| `src/features/buddy/scene.ts`               | One frame: room, desk, buddy, and the pose of each mood.        |
| `src/features/buddy/buddies.ts`             | Names, looks, forms and small habits of each buddy.             |
| `src/features/buddy/pieces.ts`              | The titles and first lines.                                     |
| `src/features/buddy/items.ts`               | The rooms and outfits, with their prices. No React.             |
| `src/features/buddy/works.ts`               | Progress, works, coins, the shop and the store.                 |
| `src/features/buddy/WorksPanel.tsx`         | The shelf and the shop.                                         |

## Tasks

- [x] 1. The model (`works.ts`, `pieces.ts`), test first: `tests/unit/buddy-works.test.ts`.
- [x] 2. The art and the move from old buddies, test first: `tests/unit/buddy-data.test.ts`.
- [x] 3. The panel: progress of the work, the finished work, the shelf and the shop.
- [x] 4. The editor corner, the pop-out window and the extension show the same buddy, room and outfit.
- [x] 5. Help, privacy page, ADR 0023, STATUS, browser tests and screenshots.
