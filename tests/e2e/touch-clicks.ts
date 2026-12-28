// What a finger's tap ends up clicking. After a touch, the browser makes a click of its own where the finger was; a
// control that changes the screen before that click (as the finger lifts) lets it land on whatever the change put
// there. A spec watches the clicks of the page and taps: the clicks that followed say which control got the tap.
import type { Locator, Page } from '@playwright/test';

declare global {
  interface Window {
    clicked?: string[];
  }
}

/** Writes down what each click of the page lands on, by its nearest `data-testid`. */
export async function watchClicks(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.clicked = [];
    document.addEventListener(
      'click',
      (event) => {
        const target = event.target as HTMLElement;
        window.clicked?.push(target.closest('[data-testid]')?.getAttribute('data-testid') ?? target.tagName);
      },
      true,
    );
  });
}

/** Taps `target` with a finger (at `options.position`, if given) and returns what the clicks that followed landed on,
 *  once the screen has repainted. */
export async function clicksOfATap(page: Page, target: Locator, options?: Parameters<Locator['tap']>[0]): Promise<string[]> {
  await page.evaluate(() => {
    window.clicked = [];
  });
  await target.tap(options);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 600))));
  return page.evaluate(() => window.clicked ?? []);
}
