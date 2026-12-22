// The browser's own Back (Chrome's on an Android tablet or a phone), in the browser, with no installed app (BASE-F05).
import { expect, type Page } from '@playwright/test';

import { shown } from './page-on-view';
import { openInside } from './router';
import { A } from './stack';
import { untilStill } from './still';

/** The browser's own Back, as its button (or Android's Back in Chrome) gives it. */
export async function browserBack(page: Page): Promise<void> {
  await page.goBack({ waitUntil: 'commit' });
}

/** A screen opened from Home inside the Hub, as its links do: the history behind it is the app's own. */
export async function fromHome(page: Page, path: string): Promise<void> {
  await page.goto(`${A}/`);
  await expect(shown(page).locator('[data-testid=home-my-app]').first()).toBeVisible();
  await openInside(page, path);
  await expect(page).toHaveURL(new RegExp(`^${A}${path}`));
  await untilStill(page);
}
