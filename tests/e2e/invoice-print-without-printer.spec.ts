// Printing an invoice on its own page where no system printer takes it (INVOICE-F18), end to end: «Print / PDF» prints
// its A4 on the device, the page the server sent, and says no error. The business's printers are switched off for the
// run and back on after it; what it makes is deleted after it.
// flow: INVOICE-F18

import { type BrowserContext, expect, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { a4, cleanInvoices, countPrints, issuedIds, openInvoice, readyToInvoice } from './invoice-helpers';
import { fleetShots, printersBackOn, printersOff } from './printing-helpers';
import { stamp } from './sale-helpers';
import { toasts } from './toast-helpers';

const KEY = 'FIX-HUB-INVOICE-PRINT-WITHOUT-PRINTER';
const RUN = stamp();

/** The printers that were on before the run (switched off for it). */
let printersOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  await (await readyToInvoice(browser)).close();
  printersOn = printersOff();
});

test.afterAll(() => {
  try {
    cleanInvoices();
  } finally {
    printersBackOn(printersOn);
  }
});

async function anInvoice(context: BrowserContext): Promise<{ id: string; number: string }> {
  const created = await api<{ id: string; number: string }>(context, A, 'POST', '/invoice/invoices', {
    customer_name: `e2e Bodas Sur ${RUN}`,
    customer_tax_id: 'B12345674',
    customer_address: 'Calle Luna 3, Madrid',
    lines: [{ description: 'e2e Cumpleaños', quantity: '1', unit_price: 10000, tax_rate: '21' }],
  });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  issuedIds.add(created.data.id);
  return created.data;
}

test('INVOICE-F18 on its page: with no system printer «Print / PDF» prints the A4 the server sent, with no error', async ({ page, context }) => {
  await login(page, A, '/invoice/invoices');
  const invoice = await anInvoice(context);
  await openInvoice(page, invoice);
  const print = shown(page).locator('[data-testid=invoice-document-print]');
  await expect(print).toBeEnabled();
  const prints = await countPrints(page);
  await print.click();
  await expect.poll(prints).toEqual({ a4: 1, screen: 0 });
  await expect(toasts(page)).toHaveCount(0);
  await fleetShots(page, `${KEY}-PAGE`, (shot) => expect(a4(shot)).toContainText(invoice.number));
});
