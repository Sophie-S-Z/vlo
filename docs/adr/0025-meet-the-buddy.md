# ADR 0025: Each writer meets a buddy once

- Status: accepted
- Date: 2026-12-27
- Changes: Phase 21, Task 2 (one tap from the welcome to the first page)

## Context

The buddy had only a small link in a corner of the editor, and a phone does not show that corner. Many writers
never met it. The owner asked for a proper introduction for every writer, and for a place in the onboarding.

## Decision

- One page, `/welcome/buddy`, holds the introduction: pick one of five buddies, then name it. "Not now" is always
  in view.
- A new writer gets it after the first tap of the welcome. Then the first page opens, with the caret in the text.
  Skip also leads to it, and then to the Library.
- Any other writer with no buddy gets it on the way to the Library. A direct link to a project never opens it, so
  it does not stand between a writer and the text.
- "Not now" sets `introduced` in the buddy's settings on this device. Vlo then never opens the page again. The
  buddy page and the corner of the editor still offer a buddy.

## Consequences

- The first word takes three actions, not two: a kind of writing, "Not now", and the first key.
- A writer who closes the page with no answer sees it at the next visit to the Library.
- The buddy's settings stay on the device, so a new device asks again.
