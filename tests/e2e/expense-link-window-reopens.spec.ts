// flow: EXPENSE-F28
// «Vincular con un gasto» closed in every way a person has (a tap outside, Escape, the «×» and «Cancelar») opens again
// for the next charge, at the three sizes, and links nothing by closing.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { presentedDialog } from './inventory-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { localOwner } from './reports-local-auth';
import { rowAction } from './service-helpers';
import { A } from './stack';

const RUN = `link-${Date.now()}`;
const TABLE = 'expense-bank-charges-table';
const CHARGES = ['Comision', 'Hosting'].map((name) => `${name} ${RUN}`);

appsOnForTheFile(['invoice', 'expense']);

test.beforeAll(() => {
  psql(
    `insert into expense_bankstatement (id, file_name, charges_read, created_at) values (gen_random_uuid(), '${RUN}.csv', ${CHARGES.length}, now());` +
      CHARGES.map(
        (name) =>
          'insert into expense_bankcharge (id, statement_id, date, description, amount, no_invoice_needed, created_at) ' +
          `select gen_random_uuid(), id, current_date, '${name}', 300, false, now() from expense_bankstatement where file_name = '${RUN}.csv';`,
      ).join(''),
  );
});
test.afterAll(() => {
  psql(`delete from expense_bankcharge where description like '%${RUN}'; delete from expense_bankstatement where file_name = '${RUN}.csv'`);
});

const WAYS_OUT: [string, (page: Page) => Promise<void>][] = [
  ['a tap outside', (page) => page.mouse.click(5, 5)],
  ['Escape', (page) => page.keyboard.press('Escape')],
  ['«×»', (page) => page.getByTestId('bank-link-close').click()],
  ['«Cancelar»', (page) => page.getByTestId('bank-link-cancel').click()],
];

for (const size of FLEET_SIZES) {
  test(`EXPENSE-F28 the window closed in any way opens again, at ${size.width}x${size.height}`, async ({ browser }) => {
    const { context, page } = await localOwner(browser, size, { language: 'es' });
    try {
      await page.goto(`${A}/expense/bank?search=${encodeURIComponent(RUN)}`);
      await expect(shown(page).locator(`[data-testid=${TABLE}-row]`)).toHaveCount(CHARGES.length);
      const ids = CHARGES.map((name) => psql(`select id from expense_bankcharge where description = '${name}'`).trim());
      for (const [turn, [way, leave]] of WAYS_OUT.entries()) {
        // Ionic ignores a tap outside while the window comes in: the way out is taken once it is up.
        await presentedDialog(page, 'bank-link', () => rowAction(page, TABLE, ids[turn % ids.length], 'link'));
        await expect(page.getByTestId('bank-link-charge'), `opens before ${way}`).toContainText(CHARGES[turn % ids.length]);
        if (turn === 1) await capture(page, `expense-link-window-reopens-${size.width}x${size.height}`);
        await expect(page.getByTestId('bank-link-expense')).toBeVisible();
        await leave(page);
        await expect(page.getByTestId('bank-link'), `closed by ${way}`).toBeHidden();
      }
      expect(psql(`select count(*) from expense_bankcharge where description like '%${RUN}' and expense_id is not null`).trim()).toBe('0');
    } finally {
      await context.close();
    }
  });
}
