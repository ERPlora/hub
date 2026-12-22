// The Excel of a ticket and the full invoice that replaces it (INVOICE-F24, INVOICE-F45), in Chrome: whichever screen it
// is downloaded from, the Invoices list or the income report, its columns add up to the figures that screen shows; the
// list's CSV does too.
import { readFileSync } from 'node:fs';

import { type Download, expect, test } from '@playwright/test';
import readXlsxFile from 'read-excel-file/node';

import { api } from './hub-api';
import { downloadFrom } from './list-tools-helpers';
import { listStrip } from './list-figures';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { cleanInvoices, issueByHand, issuedIds, readyToInvoice } from './invoice-helpers';

const RECIPIENT = { customer_name: 'e2e Replaced', customer_tax_id: 'B12345674', customer_address: 'Calle Luna 3' };

const strip = listStrip('invoice-list-figures', '[data-testid=invoice-list-row]', ['invoiced']);

let ticket: { number: string };
let full: { number: string };

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  ticket = await issueByHand(context, {
    series_code: 'TICKET',
    lines: [{ description: 'Menú', quantity: '1', unit_price: 2000, tax_rate: '10' }],
  });
  const replaced = await api<{ invoice: { id: string; number: string } }>(context, A, 'POST', '/invoice/invoices/substitute', {
    number: ticket.number,
    ...RECIPIENT,
  });
  expect(replaced.status, JSON.stringify(replaced.data)).toBe(200);
  full = replaced.data.invoice;
  issuedIds.add(replaced.data.invoice.id);
  await context.close();
});

test.afterAll(() => cleanInvoices());

/** The file as a spreadsheet reads it: what a column adds up to, in cents, and a cell of a document by its number. */
async function read(file: Download) {
  const [{ data }] = await readXlsxFile(readFileSync((await file.path()) as string));
  const [headers, ...rows] = data;
  const sum = (header: string) => {
    const at = headers.indexOf(header);
    expect(at, `${header} in ${headers.join(', ')}`).toBeGreaterThanOrEqual(0);
    return rows.reduce((total, row) => total + Math.round(Number(row[at] ?? 0) * 100), 0);
  };
  const cell = (number: string, header: string) => rows.find((row) => row[0] === number)?.[headers.indexOf(header)];
  return { sum, cell };
}

test('the list’s Excel adds up to its «Invoiced» figure', async ({ page }) => {
  await login(page, A, '/invoice/invoices');
  await expect(shown(page).locator('[data-testid=invoice-list-row]').first()).toBeVisible();

  const { sum, cell } = await read(await downloadFrom(page, 'invoice-list', 'xlsx'));

  const euros = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' });
  await expect(strip.value(page, 'invoiced')).toHaveText(euros.format(sum('Total') / 100));
  expect([cell(ticket.number, 'Total'), cell(full.number, 'Total'), cell(full.number, 'Replaces')]).toEqual([22, null, ticket.number]);
});

test('the list’s CSV adds up to its «Invoiced» figure and names the replaced ticket', async ({ page }) => {
  await login(page, A, '/invoice/invoices');
  await expect(shown(page).locator('[data-testid=invoice-list-row]').first()).toBeVisible();

  const file = await downloadFrom(page, 'invoice-list', 'csv');
  const [headers, ...rows] = readFileSync((await file.path()) as string, 'utf8')
    .replace('\uFEFF', '')
    .trim()
    .split(/\r?\n/)
    .map((row) => row.split(','));

  const total = headers.indexOf('Total');
  const cents = rows.reduce((sum, row) => sum + Math.round(Number(row[total]) * 100), 0);
  const euros = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' });
  await expect(strip.value(page, 'invoiced')).toHaveText(euros.format(cents / 100));
  const replacing = rows.find((row) => row[0] === full.number);
  expect([replacing?.[total], replacing?.[headers.indexOf('Replaces')]]).toEqual(['', ticket.number]);
});

test('the income report’s Excel adds up to its figures', async ({ page }) => {
  await login(page, A, '/invoice/revenue');
  const button = shown(page).locator('[data-testid=invoice-revenue-export]');
  await expect(button).toBeEnabled();
  const saved = page.waitForEvent('download');
  await button.click();

  const { sum, cell } = await read(await saved);

  const shownFigures = await api<{ base: number; tax: number; total: number }>(page.context(), A, 'GET', '/invoice/revenue?period=this_month');
  expect(shownFigures.status).toBe(200);
  expect({ base: sum('Taxable base'), tax: sum('Tax'), total: sum('Total') }).toEqual({
    base: shownFigures.data.base,
    tax: shownFigures.data.tax,
    total: shownFigures.data.total,
  });
  expect(cell(full.number, 'Replaces')).toBe(ticket.number);
});
