// flows: INVOICE-F44 «Ver en el Inicio los ingresos del mes» and INVOICE-F45 «Ver el informe de ingresos de un periodo»,
// in Chrome. The real case: a business that only invoices issues and collects one invoice of 2.385,00 € without VAT
// (2.885,85 € with it) to «FOSTER FOOD ESPAÑA, S.A.». The owner, in Spanish, sees it first on the Home, above the row in
// colour, and the card opens the report: its figures, the last twelve months and the customer's whole name on a phone.
// Every size leaves its capture with nothing past the right edge. What it issues is deleted after it (`cleanInvoices`).
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { signedInSpanish } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { A } from './stack';
import { cleanInvoices, FLOW_VIEWPORTS, issueByHand, readyToInvoice } from './invoice-helpers';

const CUSTOMER = 'e2e FOSTER FOOD ESPAÑA, S.A.';
const BOARD = 'dashboard-hub';
const money = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
const euros = (cents: number) => money.format(cents / 100).replace(/\s/g, ' ');
const plain = (text: string) => text.replace(/\s/g, ' ').trim();

interface Revenue {
  base: number;
  total: number;
}

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  const invoice = await issueByHand(context, {
    customer_name: CUSTOMER,
    customer_tax_id: 'B12345674',
    customer_address: 'Calle Mayor 1, Madrid',
    lines: [{ description: 'Catering de diciembre', quantity: '1', unit_price: 238500, tax_rate: '21' }],
  });
  const paid = await api(context, A, 'POST', '/invoice/invoices/mark_paid', { invoice_id: invoice.id });
  expect(paid.status, JSON.stringify(paid.data)).toBe(200);
  await context.close();
});

test.afterAll(() => cleanInvoices());

async function revenueNow(page: Page): Promise<Revenue> {
  const read = await api<Revenue>(page.context(), A, 'GET', '/invoice/revenue?period=this_month');
  expect(read.status).toBe(200);
  return read.data;
}

const panel = (page: Page): Locator => shown(page).locator('[data-testid="widget-board"] [data-testid="widget"][data-key="invoice.revenue"]');

test('INVOICE-F44: the month’s revenue heads the Home and leads to the report', async ({ browser }) => {
  for (const size of FLOW_VIEWPORTS) {
    const { context, page } = await signedInSpanish(browser, size, '/');
    // The board this browser has not arranged: the catalogue's defaults, in their order.
    await page.evaluate((key) => localStorage.removeItem(key), BOARD);
    await page.reload();
    const revenue = await revenueNow(page);
    expect(revenue.base).toBeGreaterThanOrEqual(238500);
    const card = panel(page);
    await expect(card).toBeVisible();
    await expect(card.locator('.ep-stat-card__label')).toHaveText(/^Ingresos de \p{L}+$/u);
    await expect(card.locator('.ep-stat-card__value')).toHaveText(euros(revenue.base));
    expect(plain(await card.getByTestId('invoice-revenue-gross').innerText())).toBe(`${euros(revenue.total)} con IVA`);
    // Above the row in colour, when the board has one.
    const lively = shown(page).getByTestId('widgets-lively');
    if (await lively.count()) {
      const [cardBox, rowBox] = [await card.boundingBox(), await lively.boundingBox()];
      expect(cardBox!.y).toBeLessThan(rowBox!.y);
    }
    expect(await horizontalOverflow(page), `Home ${size.label}`).toBe(0);
    await card.scrollIntoViewIfNeeded();
    await capture(page, `APP-INVOICE-F44-${size.label}`);
    if (size.label === '1440') {
      await card.click();
      await expect(page).toHaveURL(/\/invoice\/revenue$/);
      await expect(shown(page).getByTestId('invoice-revenue-revenue')).toBeVisible();
    }
    await context.close();
  }
});

test('INVOICE-F45: the revenue report says the month’s figures and the customer’s whole name', async ({ browser }) => {
  for (const size of FLOW_VIEWPORTS) {
    const { context, page } = await signedInSpanish(browser, size, '/invoice/revenue');
    const revenue = await revenueNow(page);
    const report = shown(page);
    await expect(report.getByTestId('invoice-revenue-revenue').locator('.ep-stat-card__value')).toHaveText(euros(revenue.base));
    await expect(report.locator('[data-testid="invoice-revenue-months"] .ep-chart__label[data-highlight]')).toHaveCount(1);
    const name = report.locator('[data-testid="invoice-revenue-customers"] .ep-chart__name', { hasText: CUSTOMER });
    await expect(name).toBeVisible();
    await expect(name).toHaveAttribute('title', CUSTOMER);
    // On a phone and a tablet the name has a line of its own and is read whole; a wide row may end it in «…».
    if (size.width < 1440) expect(await name.evaluate((element) => element.scrollWidth <= element.clientWidth), `${CUSTOMER} at ${size.label}`).toBe(true);
    // No period cut either.
    for (const label of await report.locator('[data-testid="invoice-revenue-periods"] ion-label').all()) {
      expect(await label.evaluate((element) => element.scrollWidth <= element.clientWidth), `${await label.innerText()} at ${size.label}`).toBe(true);
    }
    expect(await horizontalOverflow(page), `report ${size.label}`).toBe(0);
    await capture(page, `APP-INVOICE-F45-${size.label}`);
    const thisMonth = await report.getByTestId('invoice-revenue-range').innerText();
    await report.getByTestId('invoice-revenue-period-last_month').click();
    await expect(report.getByTestId('invoice-revenue-range')).not.toHaveText(thisMonth);
    await context.close();
  }
});
