# Narrow widths: what a card, a row and a nav item do below 400px

Written because three phone-width defects were found by a person looking at a
screen in one evening (`/my-bookings` laid out at 462px, the `/become-partner`
carousel leaking its overflow, the French bottom-nav label clipping in a 70px
slot). Each was fixed at the site of the symptom and nothing generalised. This
is the rule they were all instances of.

Below 400px (and by default, mobile-first, at every width):

## 1. A card is one column, and its actions are full width

- A card's content stacks. Multi-column layout inside a card starts at `sm:`
  (640px), never at the base width.
- A card's actions stack: one control per line, `w-full`, `min-h-[44px]`.
- A card may not declare a width larger than its container. `min-w-*` on a card
  is a bug at phone width; if a table needs a fixed width, the table scrolls
  inside its own container, not the page.

Prevents: the 462px `/my-bookings` layout, where a card's action column was a
row of buttons that could not wrap.

## 2. A row of more than two controls wraps; it never bleeds

- Any row holding three or more interactive controls gets `flex-wrap`.
- If the row is a rail that must stay one line (a filter chip row, a tab
  strip), it scrolls horizontally inside its own container with
  `overflow-x-auto` and paint containment (`contain-paint`), so its overflow
  never reaches the document.
- No row may resolve to a fixed pixel width that exceeds the viewport.

Prevents: the `/become-partner` carousel leaking overflow into the document
scroll width.

## 3. A nav item has a fixed slot, and its label may shorten, never clip

- Nav items share one grid: `repeat(N, minmax(0, 1fr))`, with `min-width: 0`
  on the item so the track can shrink.
- The item's target is at least 44px tall.
- The label is one line, `min-width: 0`, `max-width: 100%`,
  `text-overflow: ellipsis`. It may ellipsize at large text sizes; it may never
  overflow its slot, wrap mid-word, or push a neighbour.
- Labels are sized in `rem`, so a visitor who raises their text size gets a
  shorter label, not a clipped one.

Prevents: the French nav label clipping with 3.7px of slack in a 70px slot.

## 4. Containers carry `min-w-0` and one overflow guard

- Any flex or grid child that holds text gets `min-w-0`; without it the child
  refuses to shrink and pushes the row wider than the screen.
- A page-level horizontal overflow guard is not the fix for a child that
  overflows. The guard hides the symptom and the layout stays wrong; fix the
  child, and keep the guard as a backstop only.

## Enforcement

- `client/src/narrow-width.guard.test.ts` asserts the nav contract (rule 3) and
  the owned card/row contracts (rules 1 and 2) at source level, so a refactor
  cannot quietly undo them.
- `client/src/mobile-overflow.browser.test.ts` measures real rendered layout at
  375px against the built app.
- Measured baseline, production, 19 Dec 2026: no document overflow on the eight
  public routes at 375 or 390. Interactive targets under 44px are common
  (24–92 per page: hero chips 36px, breadcrumb links 20px, footer links 16px),
  so the 44px target is enforced for primary controls (card actions, form
  fields, nav items, price and contact controls) and the rest is a backlog, not
  a build failure. A blanket rule would fail today on almost every page and
  teach everyone to ignore the test.
