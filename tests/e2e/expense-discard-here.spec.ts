// EXPENSE-F07 from the review: discarding an expense there goes back to the list and the review never says that the
// expense could not be loaded, whichever arrives first, the answer to the discard or the live notice that it is gone. The
// screen is watched from inside the page, so a notice painted only for the length of the way back still counts.
import { expect, type Page, test } from '@playwright/test';

import { expenseToReview, forgetExpenses } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { A } from './stack';

const keys: string[] = [];

appsOnForTheFile(['invoice', 'expense']);
test.afterAll(() => forgetExpenses(keys));

/** From now on, whether the review says that the expense could not be loaded, even for a moment. */
async function watch(page: Page): Promise<() => Promise<boolean>> {
  await page.evaluate(() => {
    const flag = window as unknown as { said?: boolean };
    flag.said = false;
    new MutationObserver(() => {
      if (/The expense could not be loaded|No se pudo cargar el gasto/.test(document.body.innerText)) flag.said = true;
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  return () => page.evaluate(() => (window as unknown as { said?: boolean }).said === true);
}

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
      if (held) {
        // The answer waits until the stream has had time to say the expense is gone, as on a slow connection.
        await page.route('**/api/expense/expenses/discard', async (route) => {
          const response = await route.fetch();
          await page.waitForTimeout(1500);
          await route.fulfill({ response });
        });
      }
      const said = await watch(page);
      await shown(page).getByTestId('expense-discard').click();
      await page.locator('.ep-confirm-dialog').last().getByRole('button', { name: /^(Discard|Descartar)$/ }).click();
      await expect(page).toHaveURL(/\/expense\/expenses$/);
      await page.waitForTimeout(1500);
      expect(await said()).toBe(false);
    });
  }
}
