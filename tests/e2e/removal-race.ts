// A record removed from the screen that follows it races the live notice that it is gone. The answer to the removal is
// held as on a slow connection, so the notice arrives first, and the screen is watched from inside the page, so a notice
// painted only for a moment still counts.
import type { Page } from '@playwright/test';

/** The answer to the requests of `path` waits `ms` once it has arrived, as on a slow connection. */
export async function holdAnswer(page: Page, path: string, ms = 1500): Promise<void> {
  await page.route(path, async (route) => {
    const response = await route.fetch();
    await page.waitForTimeout(ms);
    await route.fulfill({ response });
  });
}

/** From now on, whether the page painted `selector` or showed text matching `text`, even for a moment. */
export async function saidMeanwhile(page: Page, sign: { selector?: string; text?: string }): Promise<() => Promise<boolean>> {
  await page.evaluate(({ selector, text }) => {
    const flag = window as unknown as { saidMeanwhile?: boolean };
    flag.saidMeanwhile = false;
    const look = () => {
      if ((selector && document.querySelector(selector)) || (text && new RegExp(text).test(document.body.innerText))) flag.saidMeanwhile = true;
    };
    new MutationObserver(look).observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
  }, sign);
  return () => page.evaluate(() => (window as unknown as { saidMeanwhile?: boolean }).saidMeanwhile === true);
}
