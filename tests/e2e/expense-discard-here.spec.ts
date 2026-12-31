// EXPENSE-F07 from the review: discarding an expense there goes back to the list and the review never says that the
// expense could not be loaded, whichever arrives first, the answer to the discard or the live notice that it is gone. The
// screen is watched from inside the page, so a notice painted only for the length of the way back still counts.
import { expect, test } from '@playwright/test';

import { expenseBeingRead, expenseToReview, forgetExpenses } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { holdAnswer, saidMeanwhile } from './removal-race';
import { A } from './stack';

const keys: string[] = [];

appsOnForTheFile(['invoice', 'expense']);
test.afterAll(() => forgetExpenses(keys));

for (const [index, size] of FLEET_SIZES.entries()) {
  for (const held of [false, true]) {
    const when = held ? 'with the live notice before the answer' : 'as usual';
    test(`At ${size.width}, EXPENSE-F07 ${when}: discarded from its review, back to the list without a load failure`, async ({ page }) => {
      // flow: EXPENSE-F07
      await page.setViewportSize(size);
      const key = `e2e-discard-${Date.now()}-${index}${held ? 'h' : ''}`;
      keys.push(key);
      const id = expenseToReview(key, 'invoice', `Discard ${key}`);
      await login(page, A, `/expense/expenses/${id}`);
      await expect(shown(page).getByTestId('expense-discard')).toBeVisible();
      if (held) await holdAnswer(page, '**/api/expense/expenses/discard');
      const said = await saidMeanwhile(page, { text: 'The expense could not be loaded|No se pudo cargar el gasto' });
      await shown(page).getByTestId('expense-discard').click();
      await page.locator('.ep-confirm-dialog').last().getByRole('button', { name: /^(Discard|Descartar)$/ }).click();
      await expect(page).toHaveURL(/\/expense\/expenses$/);
      await page.waitForTimeout(1500);
      expect(await said()).toBe(false);
    });
  }
}

// EXPENSE-F07 enters a document still being read too: uploaded by mistake, it goes without waiting for its reading.
for (const [index, size] of FLEET_SIZES.entries()) {
  test(`At ${size.width}, EXPENSE-F07 while its document is still being read: discarded from its review, back to the list`, async ({ page }) => {
    // flow: EXPENSE-F07
    await page.setViewportSize(size);
    const key = `e2e-discard-reading-${Date.now()}-${index}`;
    keys.push(key);
    const id = expenseBeingRead(key);
    await login(page, A, `/expense/expenses/${id}`);
    await expect(shown(page).getByTestId('expense-discard')).toBeVisible();
    await expect(shown(page).getByTestId('expense-save')).toHaveCount(0);
    await expect(shown(page).getByTestId('expense-confirm')).toHaveCount(0);
    await shown(page).getByTestId('expense-discard').click();
    await page.locator('.ep-confirm-dialog').last().getByRole('button', { name: /^(Discard|Descartar)$/ }).click();
    await expect(page).toHaveURL(/\/expense\/expenses$/);
    await expect(shown(page).getByText(`${key}.pdf`)).toHaveCount(0);
  });
}
