// System › Updates when the version cannot be read: «We could not read the system» with «Retry» sits under the title,
// across the tab, at the three sizes, never beside the title pushed past the right edge; «Retry» reads it again.
// flow: BASE-F41
import { type Browser, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { failLiveRead } from './live-subscriptions';
import { hostPage, signedInSpanish } from './login';
import { horizontalOverflow, testid, THREE_SIZES } from './page-on-view';
import { A } from './stack';

const STATUS = 'base.system.status';

async function openFailing(browser: Browser, viewport: { width: number; height: number }) {
  const opened = await hostPage(browser, A, { viewport, next: '/system#updates' });
  await failLiveRead(opened.page, STATUS);
  await opened.page.reload();
  return opened;
}

/** The error is on screen under the title, as wide as the tab's content, and nothing scrolls sideways. */
async function sitsUnderTheTitle(page: Page): Promise<void> {
  const error = testid(page, 'system-release-error');
  await expect(error).toBeVisible();
  await expect(error).toBeInViewport({ ratio: 1 });
  await expect(testid(page, 'system-release-retry')).toBeInViewport({ ratio: 1 });
  const tab = await testid(page, 'system-updates').boundingBox();
  const title = await testid(page, 'system-updates').locator('h2').boundingBox();
  const box = await error.boundingBox();
  if (!tab || !title || !box) throw new Error('the tab, its title or the error has no box');
  expect(box.y, 'under the title').toBeGreaterThanOrEqual(title.y + title.height);
  expect(box.width, 'across the tab').toBeGreaterThanOrEqual(tab.width - 32 - 1);
  expect(await horizontalOverflow(page), 'no sideways scroll').toBeLessThanOrEqual(0);
}

for (const { label, ...viewport } of THREE_SIZES) {
  test(`a version that cannot be read says so under the title, with «Retry», at ${label}`, async ({ browser }) => {
    const { context, page } = await openFailing(browser, viewport);
    try {
      await expect(testid(page, 'system-release-error')).toContainText('We could not read the system');
      await sitsUnderTheTitle(page);
      await expect(testid(page, 'system-release-notes')).toBeVisible();
      await page.mouse.move(0, 0);
      await capture(page, `BASE-F41-release-error-${label}`, { fullPage: true });
      await page.unrouteAll({ behavior: 'wait' });
      await testid(page, 'system-release-retry').click();
      await expect(testid(page, 'system-release-version')).toContainText('You are on ');
      await expect(testid(page, 'system-release-error')).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
}

test('in Spanish, the error and «Retry» are in Spanish, under the title', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, THREE_SIZES[1], '/system#updates');
  try {
    await failLiveRead(page, STATUS);
    await page.reload();
    await expect(testid(page, 'system-release-error')).toContainText('No se pudo consultar el sistema');
    await expect(testid(page, 'system-release-retry')).toHaveText('Reintentar');
    await sitsUnderTheTitle(page);
  } finally {
    await context.close();
  }
});
