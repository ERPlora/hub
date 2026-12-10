// flow: EXPENSE-F10
// Expenses › Expenses in Spanish with an expense of 12.345,99 € and, in another row, one still named by its file, a
// long word: the Total column stays in the table and shows the amount whole, «€» included, on a desk, a tablet and a
// phone. A figure is never cut, with or without «…»: before that, a less important column goes under the row or the name
// gives up room. Amounts of five figures are what showed it; four fit anyway.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { forgetExpenses, insertExpense } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, testid } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { stamp } from './sale-helpers';
import { A } from './stack';
import { settled } from './still';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;
const RUN = stamp();
const SUPPLIER = `Cifras ${RUN}`;
/** An expense with no supplier yet is named by its file: `e2e-<key>.pdf`, one long word. */
const FILE_KEY = `${RUN}_factura_electricidad_octubre`;
/** «12.345,99 €» as Intl paints it in Spanish, a no-break space before «€». */
const AMOUNT = /^12\.345,99\s€$/;

appsOnForTheFile(['expense']);
test.beforeAll(() => {
  insertExpense(RUN, `F-${RUN}`, { supplier: SUPPLIER, total: 1234599 });
  insertExpense(FILE_KEY, `G-${RUN}`, { supplier: '' });
});
test.afterAll(() => forgetExpenses([RUN, FILE_KEY]));

test('EXPENSE-F10 — an expense of 12.345,99 € shows its total whole in the list, at every size', async ({ browser }) => {
  const { context, page } = await localOwner(browser, SIZES[0], { language: 'es' });
  try {
    await page.goto(`${A}/expense/expenses?period=all`);
    await saveSessionForTheSweep(context);
    await testid(page, 'expense-table-search').locator('input').fill(RUN);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await settled(page);
      await expect(testid(page, 'expense-table-row')).toHaveCount(2);
      const row = testid(page, 'expense-table-row').filter({ hasText: SUPPLIER });
      // The total is the list's most important column: it stays in the table, also on the phone.
      const total = row.locator('[data-column="total"]').getByTestId('expense-total');
      await expect(total).toHaveText(AMOUNT);
      // The text as painted, not its element: a flex item may be narrower than its text, which then runs out of it.
      const cut = await total.evaluate((el) => {
        const holder = el.closest('td') ?? el;
        const style = getComputedStyle(holder);
        const box = holder.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(el);
        const text = range.getBoundingClientRect();
        const over = Math.max(text.right - (box.right - parseFloat(style.paddingRight)), box.left + parseFloat(style.paddingLeft) - text.left);
        return Math.max(0, Math.round(over * 10) / 10);
      });
      expect(cut, `the total runs ${cut}px out of its cell at ${size.width}`).toBeLessThanOrEqual(0.5);
      expect(await horizontalOverflow(page), `nothing runs past the right edge at ${size.width}`).toBe(0);
      await capture(page, `FIGURE-WHOLE-expenses-${size.width}`);
    }
  } finally {
    await context.close();
  }
});
