// Where a click lands: for a helper that presses whichever of two things a folding bar or row shows when the click goes
// through (`rowAction` of service-helpers.ts, `pressAssistant` of topbar.ts), never the one it saw a moment before; and
// a tablet's repeated tap, the second one on the same spot of the screen whatever is there by then (`tapTwice`).
import type { Locator, Page } from '@playwright/test';

import { settled } from './still';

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

/** Taps `button` where it is, waits for the server's answer to `route` and taps the same spot again; then waits for every
 *  answer to that route and for the page to settle. Gives the statuses the server answered, in order. */
export async function tapTwice(page: Page, button: Locator, route: string): Promise<number[]> {
  const ours = (url: string) => new URL(url).pathname === `/api${route}`;
  const answers: Array<Promise<number>> = [];
  const watch = (sent: { method(): string; url(): string; response(): Promise<{ status(): number } | null> }) => {
    if (sent.method() === 'POST' && ours(sent.url())) answers.push(sent.response().then((r) => r?.status() ?? 0));
  };
  page.on('request', watch);
  try {
    const box = (await button.boundingBox())!;
    const answered = page.waitForResponse((r) => r.request().method() === 'POST' && ours(r.url()));
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await answered;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const statuses = await Promise.all(answers);
    await settled(page);
    return statuses;
  } finally {
    page.off('request', watch);
  }
}
