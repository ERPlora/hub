// Where a click lands: for a helper that presses whichever of two things a folding bar or row shows when the click goes
// through (`rowAction` of service-helpers.ts, `pressAssistant` of topbar.ts), never the one it saw a moment before.
import type { Locator, Page } from '@playwright/test';

/** Clicks `target` and says the `data-testid` of what the click landed on. A locator that matches either of two things
 *  (`a.or(b)`) is resolved again on each try, so the answer is what was there when the click went through: a click
 *  Playwright held back, because something else was under the pointer, never reaches the page's listeners. */
export async function clickLanding(page: Page, target: Locator): Promise<string | null> {
  type Landing = Window & { e2eClickLanding?: string | null };
  await page.evaluate(() => {
    const record = (event: Event) => {
      (window as Landing).e2eClickLanding = (event.target as Element | null)?.closest('[data-testid]')?.getAttribute('data-testid') ?? null;
    };
    (window as Landing).e2eClickLanding = undefined;
    document.addEventListener('click', record, { capture: true, once: true });
  });
  await target.click();
  return page.evaluate(() => (window as Landing).e2eClickLanding ?? null);
}
