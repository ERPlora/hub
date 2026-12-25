// The price and the quantity of an item written with their thousands grouped, as in Spain («1.234,50»), on the sheet of a
// quote and of a manual invoice: the row and the totals count them. A figure that reads two ways («1.250») says so on
// saving, a price above the sheet and a quantity under its row, and nothing is saved until it reads one way. In Spanish, at a computer's, a tablet's and a phone's size.
// flow: INVOICE-F03, INVOICE-F28, INVOICE-F36, INVOICE-F38
import { type Browser, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { deleteQuotes } from './invoice-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown, FLEET_SIZES } from './page-on-view';
import { psql } from './psql';
import { cutFigures } from './sheet-figures';

const CUSTOMER = 'e2e Miles agrupados';
const SHEETS = [
  { name: 'quote', address: '/invoice/quotes/new', send: 'quote-sheet-save', paper: 'quote-sheet-paper' },
  { name: 'manual-invoice', address: '/invoice/invoices/new', send: 'invoice-sheet-issue', paper: 'invoice-sheet-paper' },
];

test.afterAll(() => deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`));

const at = (page: Page, testid: string) => shown(page).locator(`[data-testid=${testid}]`);

async function writeItem(page: Page, price: string, quantity = '1'): Promise<void> {
  await at(page, 'sheet-row-1-description').fill('Reforma de cocina');
  await at(page, 'sheet-row-1-qty').fill(quantity);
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

for (const sheet of SHEETS) {
  for (const size of FLEET_SIZES) {
    test(`a ${sheet.name} counts a quantity of «1.250,5», and asks which one «2.500» is, at ${size.width}`, async ({ browser }) => {
      await inSpanish(browser, size, sheet.address, async (page) => {
        await writeItem(page, '0,08', '1.250,5');
        await expect(at(page, 'sheet-row-1-amount')).toHaveText(/100,04/);
        await writeItem(page, '0,09', '2.500');
        await expect(at(page, 'sheet-row-1-amount')).toHaveText('');
        expect(await cutFigures(at(page, sheet.paper))).toEqual([]);
        await at(page, sheet.send).locator('visible=true').click();
        const error = at(page, 'sheet-row-1-error');
        await expect(error).toContainText('«2.500» tanto puede ser 2500 como 2,5');
        await error.scrollIntoViewIfNeeded();
        await capture(page, `quantity-two-ways-${sheet.name}-${size.width}x${size.height}`);
        await at(page, 'sheet-row-1-qty').fill('2500');
        await expect(error).toHaveCount(0);
        await expect(at(page, 'sheet-row-1-amount')).toHaveText(/225,00/);
      });
    });
  }
}

test('a quote whose quantity reads two ways is not saved until it reads one, and keeps the one written', async ({ browser }) => {
  await inSpanish(browser, FLEET_SIZES[0], '/invoice/quotes/new', async (page) => {
    const saved = () => Number(psql(`select count(*) from invoice_quote where customer_name = '${CUSTOMER}'`));
    const before = saved();
    await at(page, 'sheet-customer-name').fill(CUSTOMER);
    await writeItem(page, '0,09', '2.500');
    await at(page, 'quote-sheet-save').locator('visible=true').click();
    await expect(at(page, 'sheet-row-1-error')).toBeVisible();
    expect(saved()).toBe(before);
    await at(page, 'sheet-row-1-qty').fill('2500');
    await at(page, 'quote-sheet-save').locator('visible=true').click();
    await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]{36}/);
    expect(psql(`select base_amount from invoice_quote where customer_name = '${CUSTOMER}' order by created_at desc limit 1`)).toBe('22500');
  });
});
