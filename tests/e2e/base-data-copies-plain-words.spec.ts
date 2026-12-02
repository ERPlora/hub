// Settings › Data › Reset › «Copies of the data» carries no paragraph explaining what a copy is: the help «?» of the
// tab tells the owner, in plain words and with no database jargon, in English and in Spanish, at the three sizes.
// flow: BASE-F37
import { expect, type Page, test } from '@playwright/test';

import { A, capture, horizontalOverflow, hostPage, saveSessionForTheSweep, settled, signedInSpanish, testid } from './helpers';

const SIZES = [
  { width: 375, height: 667 },
  { width: 820, height: 1180 },
  { width: 1280, height: 720 },
] as const;

const RESET = '/settings?data=reset#data';
const JARGON = /postgres|pg_restore|pg_dump|sql/i;

async function helpExplainsTheCopies(page: Page, kept: string, name: string): Promise<void> {
  await expect(testid(page, 'dumps-card')).toBeVisible();
  await expect(testid(page, 'dumps-loading')).toHaveCount(0);
  await expect(page.locator('[data-testid="dumps-card"] h3 + p')).toHaveCount(0);
  await testid(page, 'help-button').click();
  const current = page.getByTestId('help-current-screen');
  await expect(current).toContainText(kept);
  await expect(page.getByTestId('help-loading')).toHaveCount(0);
  expect(await current.innerText()).not.toMatch(JARGON);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await settled(page);
  await capture(page, name);
}

for (const viewport of SIZES) {
  const size = `${viewport.width}×${viewport.height}`;

  test(`the help says what a copy of the data is, in plain English, at ${size}`, async ({ browser }) => {
    const { context, page } = await hostPage(browser, A, { viewport, next: RESET });
    try {
      await helpExplainsTheCopies(page, 'keeps it for 90 days', `BASE-F37-copies-help-en-${viewport.width}`);
      await saveSessionForTheSweep(context);
    } finally {
      await context.close();
    }
  });

  test(`the help says what a copy of the data is, in plain Spanish, at ${size}`, async ({ browser }) => {
    const { context, page } = await signedInSpanish(browser, viewport, RESET);
    try {
      await helpExplainsTheCopies(page, 'la guarda 90 días', `BASE-F37-copies-help-es-${viewport.width}`);
      await saveSessionForTheSweep(context);
    } finally {
      await context.close();
    }
  });
}
