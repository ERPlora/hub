// The price of an item written with its thousands grouped, as in Spain («1.234,50»), on the sheet of a quote and of a
// manual invoice: the row and the totals count it. A price that reads two ways («1.250») says so on saving and nothing
// is saved until it is written with its decimals. In Spanish, at a computer's, a tablet's and a phone's size.
// flow: INVOICE-F03, INVOICE-F28, INVOICE-F36, INVOICE-F38
import { type Browser, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { deleteQuotes } from './invoice-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown, FLEET_SIZES } from './page-on-view';
import { psql } from './psql';

const CUSTOMER = 'e2e Miles agrupados';
const SHEETS = [
  { name: 'quote', address: '/invoice/quotes/new' },
  { name: 'manual-invoice', address: '/invoice/invoices/new' },
];

test.afterAll(() => deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`));

const at = (page: Page, testid: string) => shown(page).locator(`[data-testid=${testid}]`);

async function writeItem(page: Page, price: string): Promise<void> {
  await at(page, 'sheet-row-1-description').fill('Reforma de cocina');
  await at(page, 'sheet-row-1-price').fill(price);
}

async function inSpanish(browser: Browser, size: { width: number; height: number }, address: string, run: (page: Page) => Promise<void>): Promise<void> {
  const { context, page } = await signedInSpanish(browser, size, address);
  try {
    await saveSessionForTheSweep(context);
    await run(page);
  } finally {
    await context.close();
  }
}

for (const sheet of SHEETS) {
  for (const size of FLEET_SIZES) {
    test(`a ${sheet.name} counts a price of «1.234,50» at ${size.width}`, async ({ browser }) => {
      await inSpanish(browser, size, sheet.address, async (page) => {
        await writeItem(page, '1.234,50');
        await expect(at(page, 'sheet-row-1-amount')).toHaveText(/1\.234,50/);
        await expect(shown(page).getByText(/1\.234,50\s€/)).not.toHaveCount(0);
        await at(page, 'sheet-row-1-price').scrollIntoViewIfNeeded();
        await capture(page, `price-thousands-${sheet.name}-${size.width}x${size.height}`);
      });
    });
  }
}

for (const size of FLEET_SIZES) {
  test(`a quote whose price reads two ways says so and is not saved until its decimals are written, at ${size.width}`, async ({ browser }) => {
    await inSpanish(browser, size, '/invoice/quotes/new', async (page) => {
      const saved = () => psql(`select count(*) from invoice_quote where customer_name = '${CUSTOMER}'`);
      const before = Number(saved());
      await at(page, 'sheet-customer-name').fill(CUSTOMER);
      await writeItem(page, '1.250');
      await at(page, 'quote-sheet-save').locator('visible=true').click();
      const failure = at(page, 'quote-sheet-failure');
      await expect(failure).toContainText('Línea 1, precio: Este importe se puede leer de dos maneras: «1.250»');
      expect(Number(saved())).toBe(before);
      await failure.scrollIntoViewIfNeeded();
      await capture(page, `price-two-ways-quote-${size.width}x${size.height}`);
      await at(page, 'sheet-row-1-price').fill('1.250,00');
      await at(page, 'quote-sheet-save').locator('visible=true').click();
      await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]{36}/);
      expect(psql(`select base_amount from invoice_quote where customer_name = '${CUSTOMER}' order by created_at desc limit 1`)).toBe('125000');
    });
  });
}
