// Quotes in Chrome (apps/invoice/WORKBOOK.md, INVOICE-F36): «Save» on a blank sheet says above it that parts of the quote
// are not complete, under «Customer» that it needs one and under the table that it needs an item. Each reason goes as
// soon as the person writes what it asks for, before pressing «Save» again, and the notice above goes with the first;
// pressed again with the customer gone, its reason is back (hub#3322). Saved at last, the quote is a draft. What the run
// makes is deleted.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { cleanInvoices, deleteQuotes, newQuoteSheet, readyToInvoice } from './invoice-helpers';
import { FLEET_SIZES, shown } from './page-on-view';
import { stamp } from './sale-helpers';

const CUSTOMER = `e2e Motivo ${stamp()}`;

test.beforeAll(async ({ browser }) => {
  await (await readyToInvoice(browser)).close();
});

// The issuer the run set up goes with it: left behind, the next spec finds a business that can already invoice.
test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name like '${CUSTOMER}%'`);
  cleanInvoices();
});

for (const size of FLEET_SIZES) {
  test(`INVOICE-F36 at ${size.width}: what «Save» says is missing goes as soon as it is written (hub#3322)`, async ({ page }) => {
    const sheet = await newQuoteSheet(page, size);
    const save = sheet.locator('[data-testid=quote-sheet-save]');
    const notice = sheet.locator('[data-testid=quote-sheet-failure]');
    const customerReason = sheet.locator('[data-testid=sheet-customer-error]');
    const tableReason = sheet.locator('[data-testid=sheet-lines-error]');
    const customer = sheet.locator('[data-testid=sheet-customer-name]');

    await save.click();
    await expect(notice).toContainText('Some parts of the quote are not complete yet.');
    await expect(customerReason).toHaveText('Enter the customer’s name or choose their card.');
    await expect(tableReason).toHaveText('Add at least one item.');
    await capture(page, `invoice-quote-refused-${size.width}`, { fullPage: true });

    await customer.fill(`${CUSTOMER} ${size.width}`);
    await expect(customerReason).toBeHidden();
    await expect(notice).toBeHidden();
    await expect(tableReason).toHaveText('Add at least one item.');
    await sheet.locator('[data-testid=sheet-row-1-description]').fill('Catering for 20');
    await sheet.locator('[data-testid=sheet-row-1-qty]').fill('2');
    await sheet.locator('[data-testid=sheet-row-1-price]').fill('45.5');
    await expect(tableReason).toBeHidden();
    await capture(page, `invoice-quote-corrected-${size.width}`, { fullPage: true });

    // Pressed again with the customer gone, its reason and the notice are back; the item, complete, says nothing.
    await customer.fill('');
    await save.click();
    await expect(customerReason).toHaveText('Enter the customer’s name or choose their card.');
    await expect(notice).toContainText('Some parts of the quote are not complete yet.');
    await expect(tableReason).toBeHidden();
    await customer.fill(`${CUSTOMER} ${size.width}`);
    await expect(customerReason).toBeHidden();

    await save.click();
    await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]{36}$/);
    await expect(shown(page).locator('[data-testid=quote-sheet-status]')).toHaveText('Draft');
  });
}
