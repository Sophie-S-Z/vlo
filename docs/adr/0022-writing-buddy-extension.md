# ADR 0022: The writing buddy, and an extension that counts and relays

- Status: accepted. ADR 0024 changes the access to sites.
- Date: 2026-12-27

## Context

The owner asked for a pixel writing buddy that types along with the writer, a window that stays on top of
other windows, and a browser extension that brings Vlo's main tools to any tab. The words on other sites
count only on pages for creative writing or essays (design
`docs/superpowers/specs/2026-12-26-writing-buddy-design.md`, plan `docs/plans/phase-22.md`).

## Decision

- Vlo runs the buddy, and the extension only counts and relays (way A of the design). The buddy, the notes,
  the sprints and the AI stay in Vlo's own code and data. The extension holds no copy of them.
- The buddy page `/buddy` is a lazy route outside the app shell, so the same page is also the small window of
  Safari (`?window=1`).
- The window that stays on top is Document Picture-in-Picture (Chrome, Edge, Brave, Arc). React renders the
  panel into it with a portal, and the panel uses no Radix portal, which would render in the tab. The
  brainstorm, which has dialogs, opens in the tab. Safari gets a small normal window, and the page says so.
- The extension counts only on the pages that the writer marks ("Creative writing" or "Essay"). It never
  reads the text of a page to guess. A mark keys on the address with no query, and a Google Doc keys on its
  id.
- The extension keeps the counts in `chrome.storage.local`, because its worker sleeps. It resends a batch
  with the same id until the buddy page acks it, and the page writes each id once. The worker answers one
  message at a time, so the messages of a page cannot cross.
- The words of other sites go in `elsewhereByDay`, beside `wordsByDay`, at most 25,000 a day. The daily
  goal and its streak add them, unless a deadline runs. The daily count, the leaderboard and the owner page
  read `wordsByDay` only.
- `BACKUP_VERSION` stays at 17. The record is optional, so an older Vlo opens a new backup and leaves it out.
- Each Vlo tab tells the buddy page that the writer types over a `BroadcastChannel`, with a key count only.
- `isWritingTarget` checks element names, not `instanceof`, because the buddy window has its own element
  classes.

## Consequences

- No migration, no new package and no new network host. The extension makes no network request.
- The words on other sites reach Vlo only while a buddy tab is open. Until then they wait in the extension.
- A batch can count twice in one case: the page writes it, then reloads before the extension gets the ack.
- Chrome warns that the extension can read all sites, because a writer can mark any site. The popup and the
  store text say what it does.
- The owner publishes to the Chrome Web Store and the App Store (`docs/extension-setup.md`). Both cost money.
- Part 2, the game loop with books, rewards and mail, is a later plan.
