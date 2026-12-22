# Lesson: recolouring a surface means re-inking everything inside it

Written 21 Dec 2026, after the theme batch (#376) shipped two regressions to
production in the same evening.

## What happened

The batch converted stock Tailwind palette classes onto theme tokens across 32
files. In four blog articles it turned a fixed dark hero (`bg-[#1C1C1E]`) into
`bg-bg-surface`, which is white in light mode, and left the ink that had been
written for the dark surface in place:

- the `h1` kept its inline `color: var(--brand-panel-ink)`, cream on white,
  measured **1.05:1** on all four live articles;
- after that was fixed, the intro paragraph (`text-ink-primary`) measured
  **1.01:1** and the date line (`text-ink-secondary`) **2.56:1**, because only the
  heading had been re-inked.

Both regressions were found by measuring the live page after the deploy, not by
the guard and not by the diff.

## Why the guard did not catch it

`server/dark-panel-headings.audit.test.ts` exists precisely for "a heading inside
a dark panel must set its own colour". It listed `/properties/for-rent` and
`/locations` and no other page. The four article pages carried the same hero and
were not in the list, so the sweep broke them with the guard green. It was still
green after the first deploy for the same reason.

## The rule

When a sweep recolours a surface, it owns **every text element inside that
surface**, not only the one it measured:

1. Enumerate the elements inside the surface: headings, paragraphs, captions,
   dates, badges, icons, borders, dividers.
2. Decide the ink for each one against the new surface, in both modes.
3. Measure the result on a rendered page in both modes, not from the class name.
4. Name every page that uses the shared surface. If a page is not covered, say so
   in the report, and extend the guard's list in the same commit.

A guard that lists some pages and not the others using the same component is
worse than no guard: it converts "not checked" into "checked and fine", which is
the failure this repository has now hit four times (the parity gate that never
compared indexes, the local suite that passed on a tree CI rejected, the chain
test that asserted the wrong thing, and this).

## The measuring habit that caught it

Compute the ratio from the rendered element and its composited background:

- read `getComputedStyle(el).color` and composite each ancestor's
  `backgroundColor` including alpha, down to the page;
- compute WCAG relative luminance and the ratio;
- do it at 390 and 1280 in both modes.

Eyeballing a screenshot is what let 1.05:1 through the first time.
