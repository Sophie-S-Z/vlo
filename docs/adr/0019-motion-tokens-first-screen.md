# ADR 0019: Motion tokens, and the sign-in screen in the main bundle

- Status: accepted. ADR 0020 moves the sign-in screen out of the main bundle.
- Date: 2026-11-29

## Context

The owner gave four briefs (UX, visual design, motion, speed) for one pass over Vlo (`docs/plans/phase-20.md`).
The audit found hard-coded durations from 0.2 s to 0.9 s, and a sign-in screen that painted at 3.8 s on a
phone profile (4x CPU, 150 ms round trip, 1.6 Mbps). The target is 2.5 s.

## Decision

- Every interface transition takes its length from five tokens in `src/styles/tokens.css`: `--dur-micro`
  120 ms, `--dur-small` 180 ms, `--dur-medium` 240 ms, `--dur-large` 300 ms and `--dur-moment` 560 ms. Only
  the zoom into the first page and a book that opens use `--dur-moment`. `useOpenBook` reads the token, so
  the CSS and the timer have one value.
- Entrances use `--ease-out`, exits `--ease-in` and moves `--ease-in-out` (`@theme` in `index.css`). The old
  `--ease-reveal` curve is gone.
- Loops that set a scene (the haze, shimmer text, the moving scenes, the leaderboard shine), the route
  progress line and the comedy rimshot keep their own lengths. They are not responses to an input.
- The sign-in screen is in the main bundle, not a lazy route. It is the first screen of each new visitor in a
  build with accounts, so a second load after the main bundle cost about 0.5 s. `libraries.ts` loads the
  backup code (JSZip and more) and the Yjs code only in the two functions that copy projects.
- The Library stays in the main bundle. A lazy Library made its cold paint 0.3 s slower, over the 2.5 s
  budget of `performance.spec.ts`.
- The theme colors stay in hex. `PAGE_COLORS` in `src/features/editor/format/palette.ts` repeats them for
  the exports (PDF and Word need sRGB), and a unit test keeps the two copies equal. OKLCH in the CSS would
  give one value two notations. New colors (shadows, overlays) use OKLCH.

## Consequences

- The initial JavaScript is 241 KB gzip (was 233 KB), under the 250 KB budget.
- Sign-in LCP is 2.4 s on the phone profile (was 3.8 s). The Library and the editor paint within 0.15 s of
  their times before, which is inside the noise of the measurement.
- A new transition uses a token. A new token needs a reason in this file.
