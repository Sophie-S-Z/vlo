# ADR 0020: An open front door

- Status: accepted
- Date: 2026-12-18

## Context

ADR 0010 put the sign-in screen first on each signed-out visit in a build with accounts. A new visitor met a
form before a word, although Vlo needs no account to write (spec, F13). "Write without an account" held only
for the browser tab, so a returning writer with no account met the wall again in each new tab. The revamp
audit (2026-12-17) ranks this wall as the first cause of writers who leave before the first word.

## Decision

- **Only an account's library needs a sign-in.** `signInLoader` (`src/app/routes.tsx`) opens `/sign-in` only
  when the open library belongs to an account (`ACTIVE_ACCOUNT !== null`) and the device has no session for
  it. Every other signed-out visit goes on: a first visit opens the welcome, and a visit with projects opens
  the Library.
- **No choice to remember.** `guestChosen`, `chooseGuest` and the `vlo:guest` tab key are gone.
- **The sign-in screen is a lazy route.** It is no longer the first screen of a new visitor, so it leaves the
  main bundle. This replaces the sign-in part of ADR 0019.
- **Sign in stays in view.** The top bar shows Sign in to each signed-out writer. On the sign-in screen,
  "Write without an account" opens the library with no account at `next`.
- **The rest of ADR 0010 stays.** Each account keeps its own library, a merge copies, and a signed-out
  account's library stays hidden until the next sign-in.

## Consequences

- A new visitor reaches the welcome with no form, and a writer with no account never sees the sign-in screen.
- A device whose account signed out still opens the sign-in screen, so it never shows an empty library with no
  account in place of the account's projects.
- The sign-in screen loads its code on first use. It paints a little later, but only a writer who chose to
  sign in waits for it.
