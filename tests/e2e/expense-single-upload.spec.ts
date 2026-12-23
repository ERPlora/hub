// EXPENSE-F01 with the upload button: a document picked alone opens its review at once, with the document in sight and
// its data loading while it is read, and the form fills in by itself when the reading ends. Discarded there
// (EXPENSE-F07), it leaves the list at once: no row of the file still «Leyendo» and no «Leyendo 1 de 1» above.
// At three sizes.
import { expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import type { Provider } from './assistant-provider';
import { capture } from './captures';
import { documentPdfs, expectReviewFilledByReading, expectReviewWhileReading, uploaded } from './expense-helpers';
import { hostPage, saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { seededProvider, spend } from './provider-helpers';
import { A } from './stack';
import { settled } from './still';

const LIST = '/expense/expenses?period=all';
/** Far less than the minute the reading row used to stay: the list has to drop it as soon as it is back. */
const AT_ONCE = 5_000;
const SIZES = [
  { width: 1280, height: 1000 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
] as const;
const turnedOn: string[] = [];
let provider: Provider | undefined;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  provider = await seededProvider();
  const { context } = await hostPage(browser, A, { next: '/expense/dashboard' });
  await turnOnMissing(context, A, ['invoice', 'expense'], turnedOn);
  await context.close();
});

// Each run reads three documents with the assistant: none of the month's readings of `a` spent before, so it runs again
// and again without using up the plan's.
test.beforeEach(() => spend(0));

test.afterAll(async ({ browser }) => {
  try {
    const { context } = await hostPage(browser, A);
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  } finally {
    await provider?.close();
  }
});

async function snap(page: Page, name: string): Promise<void> {
  await settled(page);
  expect(await horizontalOverflow(page), name).toBe(0);
  await capture(page, name);
}

/** Discards the reviewed expense: it leaves the list at once, and the next size reads its document as no duplicate. */
async function discard(page: Page, name: string): Promise<void> {
  await shown(page).getByTestId('expense-discard').click();
  await page.locator('.ep-confirm-dialog').last().getByRole('button', { name: 'Descartar' }).click();
  await expect(page).toHaveURL(/\/expense\/expenses$/);
  await expect(shown(page).locator('.data-table')).toBeVisible();
  await expect(shown(page).getByTestId('expense-reading-progress')).toHaveCount(0, { timeout: AT_ONCE });
  await expect(shown(page).getByText(name)).toHaveCount(0, { timeout: AT_ONCE });
}

test('EXPENSE-F01 and F07: a document picked alone opens its review while read and, discarded there, leaves the list', async ({ browser }) => {
  test.setTimeout(300_000);
  for (const size of SIZES) {
    const { context, page } = await signedInSpanish(browser, size, LIST);
    context.setDefaultTimeout(30_000);
    try {
      await saveSessionForTheSweep(context);
      await page.emulateMedia({ colorScheme: 'light' });
      await expect(shown(page).locator('.data-table')).toBeVisible();
      const name = `expense-single-${size.width}.pdf`;
      const kept = uploaded(page, 1);
      await shown(page).getByTestId('expense-file-input').setInputFiles(await documentPdfs(context, [name]));
      await kept;
      await expectReviewWhileReading(page, name);
      await snap(page, `expense-single-reading-${size.width}-light`);
      await expectReviewFilledByReading(page);
      await expect(shown(page).getByTestId('expense-confirm')).toBeVisible();
      await snap(page, `expense-single-read-${size.width}-light`);
      await discard(page, name);
      await snap(page, `expense-single-discarded-${size.width}-light`);
    } finally {
      await context.close();
    }
  }
});
