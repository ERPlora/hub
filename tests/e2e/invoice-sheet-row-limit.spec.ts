// The rows a sheet takes, in Chrome (apps/invoice/WORKBOOK.md, INVOICE-F36): a quote of 100 rows with one item
// more is not saved, and the sheet says how many rows fit and how many there are, above it and under the table, where the
// person is after adding it. Without one of its notes it is saved. What the run makes is deleted.
import { type BrowserContext, expect, type Locator, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { cleanInvoices, deleteQuotes, readyToInvoice } from './invoice-helpers';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { stamp } from './sale-helpers';
import { A } from './stack';

const CUSTOMER = `e2e Obra ${stamp()}`;
const TOO_MANY = 'At most 100 rows fit, counting items, sections and notes, and there are 101.';
const NOTE = { kind: 'note', description: 'Mind the stairs' };
const ITEM = { description: 'Hours of work', quantity: '1', unit_price: 1000, tax_rate: '21' };

let context: BrowserContext;
test.beforeAll(async ({ browser }) => {
  context = await readyToInvoice(browser);
});

test.afterAll(async () => {
  deleteQuotes(`select id from invoice_quote where customer_name like '${CUSTOMER}%'`);
  cleanInvoices();
  await context.close();
});

/** Adds a row at the end of the sheet and writes it. */
async function addItem(sheet: Locator): Promise<void> {
  await sheet.locator('[data-testid=sheet-add-item]').click();
  await sheet.locator('[data-testid^=sheet-row-][data-testid$=-description]').last().fill('One item more');
  await sheet.locator('[data-testid^=sheet-row-][data-testid$=-price]').last().fill('10');
}

for (const size of FLEET_SIZES) {
  test(`INVOICE-F36 at ${size.width}: a quote with 101 rows says that 100 fit, and is saved without one (hub#4300)`, async ({ page }) => {
    const rows = [NOTE, ...Array.from({ length: 99 }, () => ITEM)];
    const made = await api<{ id: string }>(context, A, 'POST', '/invoice/quotes', { customer_name: `${CUSTOMER} ${size.width}`, lines: rows });
    expect(made.status, JSON.stringify(made.data)).toBe(201);
    await page.setViewportSize(size);
    await login(page, A, `/invoice/quotes/${made.data.id}`);
    const sheet = shown(page);
    const save = sheet.locator('[data-testid=quote-sheet-save]');
    const notice = sheet.locator('[data-testid=quote-sheet-failure]');
    const underTable = sheet.locator('[data-testid=sheet-lines-error]');

    await addItem(sheet);
    await save.click();
    await expect(notice).toContainText(TOO_MANY);
    await expect(underTable).toHaveText(TOO_MANY);
    await underTable.scrollIntoViewIfNeeded();
    await capture(page, `invoice-sheet-row-limit-table-${size.width}`);
    await notice.scrollIntoViewIfNeeded();
    await capture(page, `invoice-sheet-row-limit-notice-${size.width}`);

    await sheet.locator('[data-testid=sheet-row-1-more]').click();
    await page.locator('[data-testid=sheet-row-1-menu-remove]').click();
    await expect(underTable).toBeHidden();
    await expect(notice).toBeHidden();
    const saved = page.waitForResponse((answer) => answer.url().endsWith('/api/invoice/quotes/update'));
    await save.click();
    expect((await saved).status()).toBe(200);
    await expect(notice).toBeHidden();
  });
}
