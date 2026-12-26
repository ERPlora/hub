// flow: EXPENSE-F10
// The filters panel of Expenses as a person uses it, at the three sizes: opened from its funnel, chosen in and applied,
// the list narrows and the address keeps the filter, also after a reload; another choice takes the place of the one set,
// by the panel or by a figure; a supplier searched for narrows it too, and «Download» takes the list as it is filtered.
import { readFileSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { expensesSearched, expenseToReview, forgetExpenses, insertExpense } from './expense-helpers';
import { choose } from './flow-helpers';
import { listStrip } from './list-figures';
import { downloadFrom, openFilters } from './list-tools-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { FLEET_SIZES, horizontalOverflow, shown, testid } from './page-on-view';
import { psql } from './psql';

const RUN = `panel-${Date.now()}`;
/** What the search leaves on the list: the names of both suppliers have it. */
const OURS = `Filtros ${RUN}`;
const POWER = `Luz ${OURS}`;
const WATER = `Agua ${OURS}`;
const KEYS = { late: `${RUN}-late`, water: `${RUN}-water`, review: `${RUN}-review` };
const TABLE = 'expense-table';
const ROW = `[data-testid=${TABLE}-row]`;

appsOnForTheFile(['invoice', 'expense']);

test.beforeAll(() => {
  insertExpense(KEYS.late, `L-${RUN}`, { supplier: POWER, due: 'current_date - 1' });
  insertExpense(KEYS.water, `W-${RUN}`, { supplier: WATER });
  expenseToReview(KEYS.review, 'receipt', POWER);
  psql(
    `insert into expense_supplier (id, name, tax_id, created_at, updated_at) values (gen_random_uuid(), '${WATER}', '', now(), now())`,
  );
  psql(`update expense_expense set supplier_id = (select id from expense_supplier where name = '${WATER}') where file_key = 'e2e/${KEYS.water}.pdf'`);
});
test.afterAll(() => {
  forgetExpenses(Object.values(KEYS));
  psql(`delete from expense_supplier where name = '${WATER}'`);
});

const strip = listStrip('expense-list-figures', ROW, ['spent', 'unpaid', 'overdue']);

/** «Aplicar» pressed: the panel is gone, and the funnel counts one filter. */
async function applied(page: Page): Promise<void> {
  await testid(page, `${TABLE}-filters-apply`).click();
  await expect(testid(page, `${TABLE}-filters-panel`)).toHaveCount(0);
  await expect(testid(page, `${TABLE}-filters-count`)).toHaveText('1');
}

/** The list shows only the expenses of `suppliers`, in any order. */
async function lists(page: Page, suppliers: string[]): Promise<void> {
  await expect(shown(page).locator(ROW)).toHaveCount(suppliers.length);
  for (const supplier of suppliers) await expect(shown(page).locator(ROW).filter({ hasText: supplier }).first()).toBeVisible();
}

for (const size of FLEET_SIZES) {
  test(`EXPENSE-F10 «Aplicar» of the filters panel narrows the list, at ${size.width}x${size.height}`, async ({ browser }) => {
    const { context, page } = await expensesSearched(browser, size, OURS);
    try {
      await lists(page, [POWER, WATER, POWER]);

      await openFilters(page, TABLE);
      await choose(page, `${TABLE}-filter-status`, 'Por revisar');
      await capture(page, `expense-filters-panel-${size.width}x${size.height}`);
      await applied(page);
      await lists(page, [POWER]);
      await expect(page).toHaveURL(/[?&]status=to_review(&|$)/);
      expect(new URL(page.url()).searchParams.has('modal'), 'the panel left the address').toBe(false);
      expect(await horizontalOverflow(page)).toBe(0);
      await capture(page, `expense-filters-applied-${size.width}x${size.height}`);

      await page.reload();
      await lists(page, [POWER]);
      await expect(testid(page, `${TABLE}-filters-count`)).toHaveText('1');

      // A figure sets its own status; the panel then changes it for another.
      await strip.pick(page, 'overdue', { count: 1, status: 'overdue' });
      await openFilters(page, TABLE);
      await choose(page, `${TABLE}-filter-status`, 'Confirmado');
      await applied(page);
      await lists(page, [POWER, WATER]);
      await expect(page).toHaveURL(/[?&]status=confirmed(&|$)/);

      await openFilters(page, TABLE);
      await testid(page, `${TABLE}-filters-clear`).click();
      await testid(page, `${TABLE}-filter-supplier_id-search`).fill(WATER);
      await testid(page, `${TABLE}-filter-supplier_id-option`).filter({ hasText: WATER }).click();
      await expect(testid(page, `${TABLE}-filter-supplier_id-chosen`)).toHaveText(WATER);
      await applied(page);
      await lists(page, [WATER]);

      const file = readFileSync(await (await downloadFrom(page, TABLE, 'csv')).path(), 'utf8');
      expect(file).toContain(`W-${RUN}`);
      expect(file, 'the file leaves out what the filter does').not.toContain(`L-${RUN}`);
    } finally {
      await context.close();
    }
  });
}
