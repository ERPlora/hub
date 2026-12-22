// flow: INVOICE-F04, INVOICE-F05, INVOICE-F16
// In English the customer's proof of purchase is a «Receipt», as the till's button that chooses it says: in the list of
// invoices, in the window that turns it into a full invoice and on the page the QR on it opens.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { cleanInventory, createProduct } from './inventory-helpers';
import { cleanInvoices, deliver, ensureIssuer, type InvoiceOut, openDialog, snapshotSeries } from './invoice-helpers';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { chargeByApi, cleanSales, stamp } from './sale-helpers';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';

const RUN = stamp();
let receipt: InvoiceOut;
let code: string;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A, locale: 'en-US' });
  await login(await context.newPage(), A, '/invoice/invoices');
  snapshotSeries();
  await ensureIssuer(context);
  const product = await createProduct(context, { name: `E2E Receipt ${RUN}`, sku: `E2E-INV-W-${RUN}`, price: 1210, tax_category_key: 'product.generic' });
  const sale = await chargeByApi(context, { lines: [{ product: product.sku }], payments: [{ method: 'card' }] });
  receipt = await deliver(context, 'sale.sale.completed', sale.id);
  const sold = await api<{ receipt_code: string | null }>(context, A, 'GET', `/sale/sales/detail?sale_id=${sale.id}`);
  code = sold.data.receipt_code ?? '';
  expect(code, 'the receipt carries the code of its public page').not.toBe('');
  await context.close();
});

test.afterAll(() => {
  try {
    cleanInvoices();
  } finally {
    cleanSales();
    cleanInventory();
  }
});

async function inEnglish(context: BrowserContext): Promise<void> {
  await context.addCookies([{ name: 'django_language', value: 'en', domain: new URL(A).hostname, path: '/' }]);
}

async function seenAtEachSize(page: Page, name: string, ready: () => Promise<void>): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await ready();
    const label = `${size.width}x${size.height}`;
    await capturedFitting(page, `${name}-${label}`, label);
  }
}

test('INVOICE-F16, F05: the list and the window of the full invoice name the receipt', async ({ page, context }) => {
  await page.setViewportSize(THREE_SIZES[2]);
  await login(page, A, '/invoice/invoices');
  await inEnglish(context);
  await saveSessionForTheSweep(context);

  await page.goto(`${A}/invoice/invoices?search=${encodeURIComponent(receipt.number)}`);
  const row = shown(page).locator('[data-testid=invoice-invoices-table-row]');
  await expect(row).toHaveCount(1);
  await expect(row.getByText('Receipt', { exact: true })).toBeVisible();
  await seenAtEachSize(page, 'INVOICE-F16-receipt-word', () => expect(row).toBeVisible());

  await page.setViewportSize(THREE_SIZES[2]);
  await page.goto(`${A}/invoice/invoices/${receipt.id}`);
  await shown(page).locator('[data-testid=invoice-document-substitute]').click();
  const dialog = openDialog(page, 'invoice-substitute');
  await expect(dialog).toContainText(`Full invoice of receipt ${receipt.number}`);
  const intro = dialog.locator('[data-testid=invoice-substitute-intro]');
  await expect(intro).toContainText('The receipt stays as it is;');
  await seenAtEachSize(page, 'INVOICE-F05-receipt-word', () => expect(intro).toBeInViewport());
});

test('INVOICE-F04: the page the QR opens names the receipt', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US' });
  try {
    const page = await context.newPage();
    await page.goto(`${A}/p/a/invoice/${code}`);
    const heading = page.locator('[data-testid=invoice-public-ticket]');
    await expect(heading).toContainText(`Receipt ${receipt.number}`);
    await expect(page.getByText('Enter your tax details to get the full invoice for this receipt.')).toBeVisible();
    await seenAtEachSize(page, 'INVOICE-F04-receipt-word', () => expect(heading).toBeVisible());

    await page.goto(`${A}/p/a/invoice/20261119-9999-000000000000`);
    await expect(page.locator('[data-testid=invoice-public-error]')).toContainText('This code opens no receipt.');
  } finally {
    await context.close();
  }
});
