// EXPENSE-F07 right after EXPENSE-F01: a document picked alone opens its review, is read there and discarded; back on
// the list it is gone at once, with no row of the file still «Leyendo» and no «Leyendo 1 de 1» above, at three sizes.
import { expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import type { Provider } from './assistant-provider';
import { capture } from './captures';
import { documentPdfs, expectReviewFilledByReading, expectReviewWhileReading, uploaded } from './expense-helpers';
import { hostPage, saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { seededProvider } from './provider-helpers';
import { A } from './stack';
import { settled } from './still';

const LIST = '/expense/expenses?period=all';
/** Far less than the minute the reading row used to stay: the list has to drop it as soon as it is back. */
const AT_ONCE = 5_000;
const turnedOn: string[] = [];
let provider: Provider | undefined;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  provider = await seededProvider();
  const { context } = await hostPage(browser, A, { next: '/expense/dashboard' });
  await turnOnMissing(context, A, ['invoice', 'expense'], turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  try {
    const { context } = await hostPage(browser, A);
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  } finally {
    await provider?.close();
  }
});

test('EXPENSE-F07: a document uploaded alone and discarded from its review leaves the list at once, at three sizes', async ({ browser }) => {
  test.setTimeout(300_000);
  for (const size of THREE_SIZES) {
    const { context, page } = await signedInSpanish(browser, size, LIST);
    context.setDefaultTimeout(30_000);
    try {
      await saveSessionForTheSweep(context);
      await page.emulateMedia({ colorScheme: 'light' });
      await expect(shown(page).locator('.data-table')).toBeVisible();
      const name = `expense-discarded-${size.label}.pdf`;
      const kept = uploaded(page, 1);
      await shown(page).getByTestId('expense-file-input').setInputFiles(await documentPdfs(context, [name]));
      await kept;
      await expectReviewWhileReading(page, name);
      await expectReviewFilledByReading(page);

      await shown(page).getByTestId('expense-discard').click();
      await page.locator('.ep-confirm-dialog').last().getByRole('button', { name: 'Descartar' }).click();
      await expect(page).toHaveURL(/\/expense\/expenses$/);
      await expect(shown(page).locator('.data-table')).toBeVisible();
      await expect(shown(page).getByTestId('expense-reading-progress')).toHaveCount(0, { timeout: AT_ONCE });
      await expect(shown(page).getByText(name)).toHaveCount(0, { timeout: AT_ONCE });

      await settled(page);
      expect(await horizontalOverflow(page), size.label).toBe(0);
      await capture(page, `expense-discarded-list-${size.label}-light`);
    } finally {
      await context.close();
    }
  }
});
