# ADR 0018: Fixes from the security review of 2026-11-29

- Status: accepted
- Date: 2026-11-29

## Context

The owner asked for a security review that tests each attack of a written brief, and a review of the App
Store rules. The review found five problems on the server. All tables already had row level security with
no policies, each function checked its caller, and no secret was in the app or the repository.

## Decision

Migration 0021 makes these changes:

- The feedback guard keys the internet address by the last entry of `X-Forwarded-For`. A client writes the
  first entries, and the Supabase edge adds the true address at the end. Before, a spammer could send a new
  first entry with each message and pass the limit of 20 messages for each address.
- `delete_my_account` and `owner_delete_account` also delete the feedback and the daily counts of the
  account. Before, these rows stayed with no account, and a message or a reply address could hold personal
  data. The blocks of the feedback guard stay, because they stop abuse.
- `owner_log` records each account that the owner adds, changes or deletes, and each block. It keeps the
  owner's id, the action, the id of the account and the parts that changed, never an email or a name. The
  owner reads it in the SQL editor. Supabase Auth keeps its own log of sign-ins (`auth.audit_log_entries`).
- `profile_put` takes a photo only when its first bytes are those of a JPEG or a WebP file, as its data URL
  says.
- The leaderboard counts at most 25,000 words for a writer on a day. The daily count comes from the
  browser, so a forged count of 1,000,000 words took the first place. The owner page still shows each
  count as it came.

## Consequences

- The old app works with migration 0021: no function changes its name, its arguments or its result.
- After a deletion, the owner page has fewer active days for the past. The totals of the deleted writer go.
- A writer who adds more than 25,000 words on a day, for example with an import, gets 25,000 for that day
  on the leaderboard.
- The anonymous functions still have caps for the whole project (for example 20 new sync spaces in an
  hour). One person with a script can use a cap up for an hour. A cap for each address is open work.
