# ADR 0024: The extension asks for each site, and for a yes first

- Status: accepted
- Date: 2026-12-27
- Changes: ADR 0022, the part on access to all sites

## Context

The owner asked to make the extension ready for the Chrome Web Store. Version 0.1.0 put its counter into every
page. Chrome then warns that the extension can "read and change all your data on all websites", and the store
reviews broad access for longer. The store's rules ask for the narrowest permissions. They also ask for a clear
text about the data in the extension itself, and a yes from the user, before the extension keeps any data. Data
that stays on the device counts too.

## Decision

- The package runs only on Vlo at first. `http` and `https` are optional host permissions. The menu asks for one
  site when the writer marks a page on it, and Chrome shows its own question.
- `chrome.scripting` registers the counter for the sites that have a mark and that the writer allowed. The worker
  also puts it into the open pages of those sites, so the writer needs no reload.
- The writer can answer after the menu closed, or change the access in the browser. The worker listens to both,
  and a mark with no access counts nothing. The menu then shows "Allow this site".
- When the last mark of a site goes, the extension gives the access back.
- The welcome page opens after the install. It says what the extension counts, keeps and shares. Before "Agree
  and start", the worker answers only the menu and the welcome page, and keeps nothing.
- The counter compares the address with the mark at each key, because a site can change its address with no new
  page load.

## Consequences

- The install warning names only Vlo's own site.
- A writer sees one more question for each new site.
- `matchOriginAsFallback`, for the typing frame of Google Docs, needs Chrome 119 or later.
- A typing frame from another site inside a marked page does not count.
