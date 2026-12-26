// flow: EXPENSE-F10
// Back from an expense to the Expenses list, at the three sizes: the list stays where the person was, in every period.
// On a desk and a tablet, on its second page, also going forward and back again and with a search and a filter; on a
// phone, with the rows that the end of its scroll had added. The address stays as it was.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { forgetExpenses, insertExpense } from './expense-helpers';
import { loadsMore, scrollToEnd } from './infinite-scroll-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep } from './login';
import { FLEET_SIZES, horizontalOverflow, shown, testid } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { A } from './stack';

const RUN = `back-${Date.now()}`;
const SUPPLIER = `Vuelta ${RUN}`;
/** Two pages of ten: the second one has two. */
const KEYS = Array.from({ length: 12 }, (_, n) => `${RUN}-${n}`);
const ROW = '[data-testid=expense-table-row]';
const YEAR = new Date().getFullYear();
const OURS = `search=${encodeURIComponent(SUPPLIER)}&size=10`;
const LISTS = [
  OURS,
  `${OURS}&period=all`,
  `${OURS}&period=${YEAR}&date_from=${YEAR}-01-01&date_to=${YEAR}-12-31`,
  `${OURS}&period=${YEAR}-01-01/${YEAR}-12-31&date_from=${YEAR}-01-01&date_to=${YEAR}-12-31`,
  `${OURS}&period=all&status=confirmed`,
];

appsOnForTheFile(['invoice', 'expense']);

test.beforeAll(() => KEYS.forEach((key, n) => insertExpense(key, `V-${n}-${RUN}`, { supplier: SUPPLIER })));
test.afterAll(() => forgetExpenses(KEYS));

const search = (page: Page): string => new URL(page.url()).search;

/** The expense is on view, no longer the list. */
async function inTheExpense(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/expense\/expenses\/[0-9a-f-]{36}$/);
  await expect(testid(page, 'expense-table')).toHaveCount(0);
  await expect(testid(page, 'expense-registry')).toBeVisible();
}

/** The list as it was left: its rows on view, and the address it had. */
async function asLeft(page: Page, rows: string[], address: string): Promise<void> {
  await expect(page).toHaveURL(`${A}/expense/expenses${address}`);
  await expect(shown(page).locator(ROW)).toHaveCount(rows.length);
  expect(await shown(page).locator(ROW).allInnerTexts()).toEqual(rows);
  // Its answer has had time to come: the list does not jump a moment later.
  await page.waitForTimeout(500);
  await expect(shown(page).locator(ROW)).toHaveCount(rows.length);
  expect(search(page)).toBe(address);
}

for (const size of FLEET_SIZES) {
  const phone = size.width < 600;
  test(`EXPENSE-F10 Back from an expense, the list is where it was, at ${size.width}x${size.height}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await localOwner(browser, size, { language: 'es' });
    try {
      for (const list of LISTS) {
        await page.goto(`${A}/expense/expenses?${list}`);
        await saveSessionForTheSweep(context);
        await expect(shown(page).locator(ROW)).toHaveCount(10);
        if (phone) {
          await expect.poll(() => loadsMore(page)).toBe(true);
          await scrollToEnd(page);
          await expect(shown(page).locator(ROW)).toHaveCount(12);
        } else {
          await testid(page, 'expense-table-page-next').click();
          await expect(page).toHaveURL(/[?&]page=2(&|$)/);
          await expect(shown(page).locator(ROW)).toHaveCount(2);
        }
        const address = search(page);
        const rows = await shown(page).locator(ROW).allInnerTexts();

        await shown(page).locator(ROW).last().click();
        await inTheExpense(page);
        await page.goBack();
        await asLeft(page, rows, address);
        await page.goForward();
        await inTheExpense(page);
        await page.goBack();
        await asLeft(page, rows, address);
      }
      expect(await horizontalOverflow(page)).toBe(0);
      await capture(page, `expense-back-to-page-${size.width}x${size.height}`);
    } finally {
      await context.close();
    }
  });
}
