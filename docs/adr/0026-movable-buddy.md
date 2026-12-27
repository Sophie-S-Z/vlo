# ADR 0026: The buddy moves, and one part holds the full buddy

- Status: accepted
- Date: 2026-12-27
- Changes: ADR 0022 (the corner buddy and the counts), ADR 0023 (the prices), ADR 0024 (the permission for Vlo's site)

## Context

The owner asked to move and resize the buddy in Vlo and in the extension, and to open and close the full buddy with
one click. The owner also asked for word and character counts, a clear progress bar, lower prices and more items.
Before, the small buddy had a fixed corner, and its link left the editor for `/buddy`. The page had no Close button.

## Decision

- `buddy/movable.ts` moves and resizes any element with the pointer or the arrow keys. It uses no React, so the
  extension uses the same code. It keeps the place as a share of the free room, from 0 to 1. A buddy in a corner
  stays in that corner when the window changes, and no window size can lose it.
- The small buddy keeps whole pixels: its size goes in steps of 40 px, from 80 to 320.
- A move is not a click, and a press does not take the focus from the text.
- `BuddyHost` holds the full buddy for the page `/buddy`, the small browser window and the new window in the editor.
  Each one has Close. Escape closes the window in the editor, and the focus goes back to the text.
- A sprint of the buddy is in `buddy/sprint.ts`, outside the parts on the screen. A closed window does not end it.
- The day record keeps characters next to words (`charsByDay`). Sync keeps the higher count of the two devices, as
  it does for words. Old data has no characters, and it still opens.
- In the extension, a click opens the full buddy in its own small window, or brings the open one to the front. A
  store extension cannot use the window that stays on top on the page of another site. That window has "Keep on top".
- The worker knows each open buddy page and gives the counts to the newest one. When that one closes, the next one
  gets them.
- The manifest names Vlo's own site as a host permission. The worker needs it to find the open buddy window and to
  put its script back after an update. Chrome already names this site in the install warning, so the warning stays
  the same.
- Prices go from 10 to 100 coins, and the shop has 12 rooms and 12 outfits. The first short work (300 words, 30
  coins) pays for an item at once.
- The small buddy always shows the counts of today and the bar. Its cross leaves its face (48 px) in the same
  place, and a click on the face brings it back. Before, only a menu brought it back, and the owner found no way.
  "Hidden" in the menu of the extension still takes the buddy off each page.

## Consequences

- The page of a site can cover the buddy or limit it. The menu of the extension always has the counts too.
- Characters count from this version. A day before it shows its words and 0 characters.
