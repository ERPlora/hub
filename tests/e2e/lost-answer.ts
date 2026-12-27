// The answer of a write lost on its way: the server does it and the connection is cut before the browser hears of it.
import { expect, type Locator, type Page } from '@playwright/test';

import { capturedAtSizes, REVIEW_SIZES } from './service-helpers';

export interface SaidAnswer {
  status: number;
  body: unknown;
}

/** The next POST to `path` reaches the server and its answer never gets to the page; later ones go through. Returns what
 *  the server had said. */
export async function loseTheAnswer(page: Page, path: string): Promise<() => SaidAnswer> {
  let said: SaidAnswer | null = null;
  await page.route(`**/api${path}`, async (route) => {
    if (route.request().method() !== 'POST' || said) return route.fallback();
    const response = await route.fetch();
    said = { status: response.status(), body: await response.json() };
    await route.abort('connectionreset');
  });
  return () => {
    expect(said, `POST ${path} reached the server`).not.toBeNull();
    return said!;
  };
}

/** `submit` pressed with its answer lost: `notice` says so in the words of `lost.said`, with the button in view at every
 *  size (or the notice, in a sheet that scrolls), once `settled` has waited for what the write changes on screen by
 *  itself. Pressed again, the answer comes through. */
export async function pressedTwice(
  page: Page,
  { submit, notice, scrolls = false, settled }: { submit: Locator; notice: Locator; scrolls?: boolean; settled?: () => Promise<void> },
  lost: { path: string; status: number; said: string; capture: string },
): Promise<void> {
  const answer = await loseTheAnswer(page, lost.path);
  await submit.click();
  await expect(notice).toHaveText(lost.said);
  expect(answer().status).toBe(lost.status);
  await settled?.();
  await capturedAtSizes(page, `lost-answer-${lost.capture}`, REVIEW_SIZES, async () => {
    if (scrolls) await notice.scrollIntoViewIfNeeded();
    await expect(scrolls ? notice : submit).toBeInViewport();
  });
  await submit.click();
}
