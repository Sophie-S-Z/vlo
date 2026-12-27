# ADR 0021: An opt-in leaderboard that ranks writing days

- Status: accepted
- Date: 2026-12-18

## Context

ADR 0012 put each writer with a profile on the leaderboard by default, and ranked the writers by their words. Phase 21 changes two parts of that:

- A writer who never chose the board showed on it to other writers. The name and the photo of a writer must go to others only after the writer agrees.
- A rank by words rewards one long day, and a large forged count could still take a high place, also with the cap of 25,000 words for each day (migration 0021). Vlo wants to reward a habit: writing on many days.

## Decision

- **Opt-in for new writers.** Migration 0022 sets the default of `profiles.on_leaderboard` to `false`. A new profile starts off the board, and the writer turns on "Show me on the leaderboard" to join. The owner decided on 2026-12-18 that writers who are on the board now stay on it, so the migration changes no row.
- **Rank by days, then words.** `leaderboard` gives a new column `days`: the days of the period on which the writer added words. It orders by `days`, then by `words`. The cap of 25,000 words for each day, the photos of migration 0020, the 50 rows and the row of the signed-in writer stay as before.
- **Week, month and year.** The page shows these three periods. The count of days is the main number, and the words are small text. A day period gives at most one day, so the page drops Today.
- **Older apps keep working.** The `words` column stays, and the server still takes the period `day`. The function needs a `drop` and a new `create`, because its return type changes, and the migration gives its grant again.

## Consequences

- The board starts small, because only writers who join show on it.
- Migration 0022 must be on the live database before the app that reads `days` goes live. It runs after migration 0021.
- The privacy page says that the board is off until the writer turns it on, and that it ranks days with words (version 24).
- This ADR changes the default of ADR 0012. The rest of ADR 0012 stays.
