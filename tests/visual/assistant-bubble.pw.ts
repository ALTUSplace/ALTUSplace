import { expect, test, type Page } from "playwright/test";

/**
 * The assistant bubble is mounted globally (`App.tsx`) and is `position: fixed`,
 * so it floats over whatever scrolls underneath it. It has covered a real
 * control twice: the Accept button on the agency dashboard at 1280, and the left
 * edge of the agency-type CTA on /become-partner at 390. Both were reported from
 * a screenshot, which is the only place a geometry bug shows up.
 *
 * This spec is the guard. It fails when:
 *  - the bubble's box intersects the mobile bottom navigation at all (that bar
 *    is how a phone visitor moves around the site), or
 *  - the bubble covers more than 15% of a visible primary CTA at the CTA's worst
 *    scroll position, at 390 or at 1280, or
 *  - the bubble is smaller than a 44px tap target at phone width.
 *
 * The 15% ceiling is deliberate: a fixed bubble always overlaps something as
 * content scrolls past it, so the honest rule is "it may clip an edge, never
 * bury the control". Anything tighter fails on a design that is working.
 *
 * Measured on the tree before the phone-width fix: 16.6% at 390 on `/` and 88%
 * at 1280 on `/` (the desktop pill, 205px wide with its label, over the
 * "browse all articles" button). Both fail here; both are 10.5% and 2.4% after.
 */
const MAX_COVERAGE = 0.15;
const MIN_TAP_TARGET = 44;
const MIN_CTA_WIDTH = 120;
const MIN_CTA_HEIGHT = 28;

type Box = { x: number; y: number; width: number; height: number };

async function bubbleBox(page: Page): Promise<Box> {
  // The wrapper div is always mounted; the button inside it is what appears, and
  // on the home page only once the hero has been scrolled past.
  const button = page.locator('div[class*="z-[46]"] button').first();
  await expect(button).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(400);
  return (await button.boundingBox())!;
}

function overlapArea(a: Box, b: Box): number {
  const w = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const h = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return w * h;
}

async function worstCoverage(page: Page, bubble: Box): Promise<{ text: string; coverage: number }> {
  return page.evaluate(
    ({ bubble, minWidth, minHeight }) => {
      // `scroll-behavior: smooth` makes scrollBy asynchronous, so a rect read
      // straight afterwards is still the pre-scroll one and every measurement
      // comes back as zero overlap. Force instant scrolling for the run.
      document.documentElement.style.scrollBehavior = "auto";
      let worst = { text: "", coverage: 0 };
      const centre = bubble.y + bubble.height / 2;
      for (const node of Array.from(document.querySelectorAll<HTMLElement>("button"))) {
        if (node.closest('div[class*="z-[46]"]')) continue;
        const initial = node.getBoundingClientRect();
        if (initial.width < minWidth || initial.height < minHeight) continue;
        // Put the control's centre on the bubble's centre: the worst position a
        // scrolling control can pass through.
        window.scrollBy(0, initial.top + initial.height / 2 - centre);
        const rect = node.getBoundingClientRect();
        const w = Math.max(0, Math.min(bubble.x + bubble.width, rect.right) - Math.max(bubble.x, rect.left));
        const h = Math.max(0, Math.min(bubble.y + bubble.height, rect.bottom) - Math.max(bubble.y, rect.top));
        const coverage = rect.width && rect.height ? (w * h) / (rect.width * rect.height) : 0;
        if (coverage > worst.coverage) {
          worst = { text: (node.innerText || node.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 60), coverage };
        }
      }
      return worst;
    },
    { bubble, minWidth: MIN_CTA_WIDTH, minHeight: MIN_CTA_HEIGHT },
  );
}

for (const path of ["/become-partner", "/"]) {
  test(`the assistant bubble never buries a control on ${path}`, async ({ page }, testInfo) => {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    if (path === "/") await page.mouse.wheel(0, 900); // the bubble waits for the hero to pass
    const bubble = await bubbleBox(page);

    const nav = page.locator(".mobile-bottom-nav").first();
    if ((await nav.count()) > 0 && (await nav.isVisible())) {
      expect(overlapArea(bubble, (await nav.boundingBox())!), "bubble overlaps the mobile bottom navigation").toBe(0);
    }

    if (testInfo.project.name === "phone-390") {
      expect(bubble.width, "the bubble is below a comfortable tap target").toBeGreaterThanOrEqual(MIN_TAP_TARGET);
      expect(bubble.height, "the bubble is below a comfortable tap target").toBeGreaterThanOrEqual(MIN_TAP_TARGET);
    }

    const worst = await worstCoverage(page, bubble);
    expect(worst.coverage, `bubble covers ${Math.round(worst.coverage * 100)}% of "${worst.text}"`).toBeLessThanOrEqual(MAX_COVERAGE);
  });
}
